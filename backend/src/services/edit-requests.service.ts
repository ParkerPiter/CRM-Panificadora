import type { PrismaClient } from '@prisma/client';
import type { AuthenticatedUser } from '../types/domain';
import { ConflictError, ForbiddenError, NotFoundError } from '../utils/errors';
import type { NotificationsService } from './notifications.service';

export class EditRequestsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly notifications: NotificationsService
  ) {}

  async requestEdit(saleId: string, reason: string, actor: AuthenticatedUser) {
    const sale = await this.prisma.sale.findUnique({
      where: { id: saleId },
    });

    if (!sale) {
      throw new NotFoundError('Sale not found', 'sale_not_found');
    }

    if (actor.role === 'VENDEDOR' && sale.sellerId !== actor.id) {
      throw new ForbiddenError('You can only request edits for your own sales', 'forbidden');
    }

    if (sale.status !== 'PENDIENTE_APROBACION') {
      throw new ConflictError(
        'Edit requests can only be submitted for sales in PENDIENTE_APROBACION status',
        'invalid_sale_state'
      );
    }

    const existingPending = await this.prisma.editRequest.findFirst({
      where: { saleId, status: 'PENDIENTE' },
    });
    if (existingPending) {
      throw new ConflictError(
        'A pending edit request already exists for this sale',
        'edit_request_already_pending'
      );
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.sale.update({
        where: { id: saleId },
        data: { status: 'EDICION_HABILITADA' },
      });

      const editRequest = await tx.editRequest.create({
        data: {
          saleId,
          requestedBy: actor.id,
          reason: reason.trim(),
          status: 'PENDIENTE',
        },
      });

      await this.notifications.notifyRoles(tx, ['CONTABILIDAD', 'SUPERADMIN'], {
        type: 'EDIT_REQUEST',
        title: `Solicitud de edición para venta ${sale.saleCode}`,
        message: `${actor.fullName} solicitó editar la venta ${sale.saleCode}. Motivo: ${reason.trim()}`,
        referenceId: editRequest.id,
      });

      return editRequest;
    });
  }

  async decide(
    requestId: string,
    decision: 'APROBADA' | 'DENEGADA',
    actor: AuthenticatedUser
  ) {
    const existing = await this.prisma.editRequest.findUnique({
      where: { id: requestId },
      include: { sale: true },
    });

    if (!existing) {
      throw new NotFoundError('Edit request not found', 'edit_request_not_found');
    }

    if (existing.status !== 'PENDIENTE') {
      throw new ConflictError(
        'Edit request has already been decided',
        'edit_request_already_decided'
      );
    }

    const now = new Date();
    return this.prisma.$transaction(async (tx) => {
      const updatedRequest = await tx.editRequest.update({
        where: { id: requestId },
        data: {
          status: decision,
          reviewedBy: actor.id,
          reviewedAt: now,
        },
      });

      if (decision === 'DENEGADA') {
        await tx.sale.update({
          where: { id: existing.saleId },
          data: { status: 'PENDIENTE_APROBACION' },
        });
      }

      await this.notifications.notifyUser(tx, existing.requestedBy, {
        type: 'EDIT_DECISION',
        title: `Solicitud de edición ${decision.toLowerCase()} (${existing.sale.saleCode})`,
        message:
          decision === 'APROBADA'
            ? `Tu solicitud de edición para ${existing.sale.saleCode} fue aprobada por ${actor.fullName}. Ya puedes modificar y reenviar la venta.`
            : `Tu solicitud de edición para ${existing.sale.saleCode} fue denegada por ${actor.fullName}. La venta volvió a PENDIENTE_APROBACION.`,
        referenceId: existing.saleId,
      });

      return updatedRequest;
    });
  }
}
