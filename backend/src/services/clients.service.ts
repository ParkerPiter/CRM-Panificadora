import type { Prisma, PrismaClient } from '@prisma/client';
import type { AuthenticatedUser } from '../types/domain';
import { ForbiddenError, NotFoundError, UnprocessableEntityError } from '../utils/errors';
import { NotificationsService } from './notifications.service';

export interface CreateClientInput {
  name: string;
  taxId: string;
  phone: string;
  address: string;
  creditLevelId?: string | null;
  sellerId?: string;
}

export interface UpdateClientInput {
  name?: string;
  taxId?: string;
  phone?: string;
  address?: string;
  creditLevelId?: string | null;
  isActive?: boolean;
}

export interface ListClientsFilters {
  sellerId?: string;
  hasCreditLevel?: boolean;
  q?: string;
}

export class ClientsService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly notifications: NotificationsService
  ) {}

  async listAll(skip: number, take: number, filters: ListClientsFilters = {}) {
    const where: Prisma.ClientWhereInput = {
      deletedAt: null,
      ...(filters.sellerId ? { sellerId: filters.sellerId } : {}),
      ...(filters.hasCreditLevel !== undefined ? { hasCreditLevel: filters.hasCreditLevel } : {}),
      ...(filters.q
        ? {
            OR: [
              { name: { contains: filters.q, mode: 'insensitive' } },
              { taxId: { contains: filters.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.client.findMany({
        where,
        include: {
          creditLevel: true,
          seller: { select: { id: true, fullName: true, username: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take,
      }),
      this.prisma.client.count({ where }),
    ]);

    return { items, total };
  }

  async listBySeller(
    sellerId: string,
    actor: AuthenticatedUser,
    skip: number,
    take: number
  ) {
    if (actor.role === 'VENDEDOR' && actor.id !== sellerId) {
      throw new ForbiddenError('Vendedores can only view their own clients', 'forbidden');
    }

    const seller = await this.prisma.user.findUnique({ where: { id: sellerId } });
    if (!seller) {
      throw new NotFoundError('Seller not found', 'seller_not_found');
    }

    return this.listAll(skip, take, { sellerId });
  }

  async create(input: CreateClientInput, actor: AuthenticatedUser) {
    const targetSellerId =
      actor.role === 'VENDEDOR' ? actor.id : (input.sellerId ?? actor.id);

    if (actor.role !== 'VENDEDOR' && input.sellerId) {
      const targetSeller = await this.prisma.user.findFirst({
        where: { id: input.sellerId, deletedAt: null, isActive: true },
      });
      if (!targetSeller) {
        throw new NotFoundError('Assigned seller not found or inactive', 'seller_not_found');
      }
    }

    let creditLevelName: string | null = null;
    if (input.creditLevelId) {
      const level = await this.prisma.creditLevel.findFirst({
        where: { id: input.creditLevelId, isActive: true },
      });
      if (!level) {
        throw new UnprocessableEntityError(
          'Selected credit level does not exist or is inactive',
          'invalid_credit_level'
        );
      }
      creditLevelName = level.name;
    }

    return this.prisma.$transaction(async (tx) => {
      const client = await tx.client.create({
        data: {
          sellerId: targetSellerId,
          name: input.name.trim(),
          taxId: input.taxId.trim(),
          phone: input.phone.trim(),
          address: input.address.trim(),
          creditLevelId: input.creditLevelId ?? null,
          hasCreditLevel: Boolean(input.creditLevelId),
        },
        include: {
          creditLevel: true,
          seller: { select: { id: true, fullName: true, username: true } },
        },
      });

      if (!client.hasCreditLevel) {
        await this.notifications.notifyRoles(tx, ['CONTABILIDAD', 'SUPERADMIN'], {
          type: 'CLIENT_NO_CREDIT',
          title: 'Cliente registrado sin nivel de crédito',
          message: `El cliente ${client.name} (${client.taxId}) fue registrado por ${actor.fullName} sin nivel de condición de crédito asignado.`,
          referenceId: client.id,
        });
      } else if (creditLevelName) {
        await this.notifications.notifyRoles(tx, ['CONTABILIDAD', 'SUPERADMIN'], {
          type: 'CLIENT_CREDIT_UPDATED',
          title: 'Cliente registrado con nivel de crédito',
          message: `El cliente ${client.name} fue registrado con condición de crédito "${creditLevelName}".`,
          referenceId: client.id,
        });
      }

      return client;
    });
  }

  async update(clientId: string, input: UpdateClientInput, actor: AuthenticatedUser) {
    const existing = await this.prisma.client.findFirst({
      where: { id: clientId, deletedAt: null },
      include: { creditLevel: true },
    });

    if (!existing) {
      throw new NotFoundError('Client not found', 'client_not_found');
    }

    if (actor.role === 'VENDEDOR' && existing.sellerId !== actor.id) {
      throw new ForbiddenError('Vendedores can only edit their own clients', 'forbidden');
    }

    let nextCreditLevelName: string | null = existing.creditLevel?.name ?? null;
    if (input.creditLevelId !== undefined) {
      if (input.creditLevelId === null) {
        nextCreditLevelName = null;
      } else {
        const level = await this.prisma.creditLevel.findFirst({
          where: { id: input.creditLevelId, isActive: true },
        });
        if (!level) {
          throw new UnprocessableEntityError(
            'Selected credit level does not exist or is inactive',
            'invalid_credit_level'
          );
        }
        nextCreditLevelName = level.name;
      }
    }

    const creditLevelChanged =
      input.creditLevelId !== undefined && input.creditLevelId !== existing.creditLevelId;

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.client.update({
        where: { id: clientId },
        data: {
          ...(input.name !== undefined ? { name: input.name.trim() } : {}),
          ...(input.taxId !== undefined ? { taxId: input.taxId.trim() } : {}),
          ...(input.phone !== undefined ? { phone: input.phone.trim() } : {}),
          ...(input.address !== undefined ? { address: input.address.trim() } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
          ...(input.creditLevelId !== undefined
            ? {
                creditLevelId: input.creditLevelId,
                hasCreditLevel: input.creditLevelId !== null,
              }
            : {}),
        },
        include: {
          creditLevel: true,
          seller: { select: { id: true, fullName: true, username: true } },
        },
      });

      if (creditLevelChanged) {
        const prevLabel = existing.creditLevel?.name ?? 'Sin asignar';
        const nextLabel = nextCreditLevelName ?? 'Sin asignar';

        await this.notifications.notifyRoles(tx, ['CONTABILIDAD', 'SUPERADMIN'], {
          type: updated.hasCreditLevel ? 'CLIENT_CREDIT_UPDATED' : 'CLIENT_NO_CREDIT',
          title: 'Condición de crédito de cliente actualizada',
          message: `Cliente ${updated.name} (Vendedor: ${updated.seller.fullName}) cambió de "${prevLabel}" a "${nextLabel}" por ${actor.fullName}.`,
          referenceId: updated.id,
        });
      }

      return updated;
    });
  }
}
