# ¿Cómo funciona el CRM de Panificadora Santa Cruz de punta a punta? {#crm-panificadora}

El CRM es una aplicación **Next.js que solo habla con una API Express**, y esta guarda todo en PostgreSQL: el navegador nunca llama al backend.

- Tres roles (Vendedor, Contabilidad, Superadmin) ven pantallas distintas y la API vuelve a validar cada permiso.[](source:doc-tecnica)
- Una venta nace con captura de pago, pasa por aprobación y termina en una Nota de despacho en PDF sin IVA.
- Se puede instalar en el teléfono como app (PWA), avisa por push y permite cambiar o recuperar la contraseña.
- Todo el despliegue va en Railway con tres servicios, y el CI bloquea el deploy si fallan las pruebas.

@answer scope="Estado del repositorio al 2026-12-30 · rama gab · MVP v1.2 + PWA, push y contraseñas"
@meta locale=es
@source doc-tecnica title="Documentación técnica y arquitectura v1.2 (docs del proyecto)"
@source ctx-front title="frontend/.agents/context.md: historial de cambios"
@source guia-railway title="docs/despliegue-railway.md"
@source ctx-2026-12-30 title="frontend/.agents/context.md: entradas del 2026-12-30 (PWA y contraseñas)"

## ¿Qué piezas forman el sistema y cómo se conectan? {#arquitectura}

@architecture id=sistema title="Frontend y backend en conjunto"
| role frontend | Interfaz Next.js |
| role backend | API y servicios |
| role database | Datos y archivos |
| role external | Usuarios y externos |
| nav | Navegador | external | block:nota-nav |
| proxy | Proxy y sesión | frontend | block:nota-proxy |
| actions | Acciones del servidor | frontend |
| mw | JWT, roles, límite | backend | block:nota-mw |
| svc | Servicios de negocio | backend |
| pg | PostgreSQL y PDF | database |
| files | Capturas de pago | database |
| fx | Tasa USD a Bs. | external |
| ext | Push y correo | external |
| nav > proxy | | emphasis |
| proxy > actions | | |
| actions > mw | Bearer JWT | security |
| mw > svc | | |
| svc > pg | | |
| svc > files | | dashed |
| svc > fx | | dashed |
| svc > ext | | dashed |

@prose id=nota-nav
| El Vendedor trabaja desde el teléfono en ruta. Contabilidad y Superadmin usan escritorio o móvil. |

@prose id=nota-proxy
| `src/proxy.ts` renueva el token de acceso antes de que venza. Las cookies son httpOnly, y `Secure` solo en producción. |

@prose id=nota-mw
| Valida firma y vencimiento del token, comprueba que el usuario siga activo y aplica el rol de cada ruta. El límite de peticiones es por IP y se configura con variables de entorno. |

@steps id=pasos-arquitectura
| s1 | Navegador | El usuario entra por HTTPS. Solo ve rutas permitidas para su rol. | sistema | nav |
| s2 | Proxy y sesión | Renueva el token y evita que el navegador toque la API. | sistema | proxy |
| s3 | JWT, roles y límite | Cada petición vuelve a validar usuario activo, rol y cupo. | sistema | mw |
| s4 | Servicios de negocio | Ventas, clientes, inventario, devoluciones y créditos viven aquí. | sistema | svc |
| s5 | PostgreSQL | Guarda datos con borrado lógico y también el PDF de cada nota. | sistema | pg |
| s6 | Push y correo | Los avisos salen por Web Push y la recuperación de contraseña por Resend. El service worker de la app instalada nunca guarda páginas con sesión. | sistema | ext |

## ¿Qué ve y puede hacer cada rol? {#roles}

| Rol | Puede hacer |
| --- | --- |
| Vendedor | Su cartera, ventas y adicionales con captura, historial, solicitar edición, devoluciones ≤ 5 días |
| Contabilidad | Todas las ventas, aprobar o rechazar, Nota de despacho o fiscal, inventario, alertas de pago |
| Superadmin | Todo lo anterior, más usuarios (editar, restablecer clave, reactivar, baja), productos, stock, niveles de crédito y panel |
| Todos | Cambiar su contraseña, instalar la app en el teléfono y activar avisos en su dispositivo |

@callout id=usuarios-nota level=note title="Usuarios y contraseñas"
| El Superadmin ya puede editar, reactivar, dar de baja y restablecer la clave de otro usuario. Siempre debe quedar al menos un Superadmin activo. |
| Las cuentas sembradas comparten `SEED_DEFAULT_PASSWORD`: cámbiala antes de usar datos reales.[](source:ctx-2026-12-30) |

## ¿Cómo se cambia o se recupera una contraseña? {#contrasenas}

@workflow id=flujo-contrasena title="Olvidé mi contraseña"
| lane persona | Persona |
| lane servidor | Servidor |
| olvido | Pide un enlace con su correo | frontend | persona |
| token | Crea un enlace de un solo uso | backend | servidor |
| correo | Envía el correo por Resend | external | servidor |
| abre | Abre el enlace y escribe la clave nueva | frontend | persona |
| valida | ¿Enlace vigente y sin usar? | backend | servidor |
| nueva | Guarda la clave y cierra sesiones | backend | servidor |
| vencido | Pide otro enlace | external | persona |
| olvido > token | siempre responde igual |
| token > correo | vence en 60 min | emphasis |
| correo > abre | |
| abre > valida | |
| valida > nueva | sí | emphasis |
| valida > vencido | no | dashed |

@steps id=pasos-contrasena
| p1 | Pide un enlace con su correo | La respuesta es la misma exista o no el correo, para no revelar quién tiene cuenta. | flujo-contrasena | olvido |
| p2 | Crea un enlace de un solo uso | Solo se guarda el hash del token. Un enlace nuevo anula los anteriores. | flujo-contrasena | token |
| p3 | Guarda la clave y cierra sesiones | La clave nueva necesita 8 caracteres con letra y número. | flujo-contrasena | nueva |

@workflow id=flujo-reset title="El Superadmin restablece la clave de otra persona"
| lane admin | Superadmin |
| lane persona | Persona |
| rest | Restablece la clave | frontend | admin |
| temp | Genera una clave temporal | backend | admin |
| ver | Ve la clave una sola vez | frontend | admin |
| entra | Entra con la clave temporal | frontend | persona |
| obliga | Solo puede elegir una clave nueva | frontend | persona |
| cambia | Cambia con la clave temporal como actual | backend | persona |
| rest > temp | cierra sus sesiones |
| temp > ver | no se guarda | emphasis |
| ver > entra | por un canal seguro |
| entra > obliga | |
| obliga > cambia | |

@callout id=cambio-propio level=note title="Cambiar mi propia contraseña"
| Desde el menú de cuenta se pide la contraseña actual. Al guardar se cierran las sesiones de los demás dispositivos y esta sigue abierta. El ojo del campo permite ver u ocultar lo escrito. |

## ¿Cómo llegan los avisos y se instala la app? {#pwa-push}

@workflow id=flujo-push title="De un aviso del sistema al teléfono"
| lane servidor | Servidor |
| lane telefono | Teléfono |
| evento | Ocurre un aviso | backend | servidor |
| guarda | Guarda y confirma | backend | servidor |
| envia | Envía Web Push | external | servidor |
| visible | ¿App visible? | frontend | telefono |
| campana | Solo la campana | frontend | telefono |
| notif | Muestra aviso | frontend | telefono |
| abre | Tocar abre pantalla | frontend | telefono |
| evento > guarda | |
| guarda > envia | 1,5 s | emphasis |
| envia > visible | |
| visible > campana | sí | dashed |
| visible > notif | no | emphasis |
| notif > abre | |

@steps id=pasos-push
| u1 | Guarda y confirma | El aviso en vivo sale antes de terminar la transacción; el push espera 1,5 s y solo sale si la notificación quedó guardada. | flujo-push | guarda |
| u2 | ¿App visible? | Si hay una ventana visible no se duplica: ya sale la campana. | flujo-push | visible |
| u3 | Tocar abre pantalla | Solo se abren rutas internas de la app. | flujo-push | abre |

@facts id=reglas-pwa
| Instalar | Android: «Instalar app» en el menú de cuenta. iPhone: Safari → Compartir → Añadir a pantalla de inicio |
| Sin conexión | Pantalla «Sin conexión»; nunca se guardan páginas con sesión, comprobantes ni respuestas de la API |
| Avisos | Se activan por dispositivo desde el menú de cuenta; cerrar sesión los desactiva. En iPhone solo con la app añadida a inicio (iOS 16.4+) |
| Claves | Sin claves VAPID el push queda desactivado y el resto funciona igual |

## ¿Cómo viaja una venta desde la ruta hasta la nota? {#venta}

@workflow id=flujo-venta title="Ciclo de una venta"
| lane ruta | Vendedor en ruta |
| lane oficina | Contabilidad |
| cliente | Elige cliente | frontend | ruta |
| items | Agrega productos | frontend | ruta |
| captura | Sube captura de pago | frontend | ruta |
| pend | Venta pendiente | backend | ruta |
| revisa | Revisa pago y pedido | backend | oficina |
| bloqueo | ¿Pidió edición? | backend | oficina |
| aprueba | Aprueba la venta | backend | oficina |
| rechaza | Rechaza la venta | external | oficina |
| nota | Genera Nota de despacho | backend | oficina |
| cliente > items | |
| items > captura | |
| captura > pend | confirma |
| pend > revisa | |
| revisa > bloqueo | |
| bloqueo > aprueba | no | emphasis |
| bloqueo > rechaza | sí, se decide primero | dashed |
| aprueba > nota | descuenta stock | emphasis |

@steps id=pasos-venta
| v1 | Elige cliente | Solo ve su propia cartera. El nivel de crédito define los días de pago. | flujo-venta | cliente |
| v2 | Sube captura de pago | Obligatoria en contado. Puede verla, ampliarla y cambiarla antes de enviar. | flujo-venta | captura |
| v3 | ¿Pidió edición? | Con una solicitud pendiente la factura queda bloqueada hasta decidirla. | flujo-venta | bloqueo |
| v4 | Aprueba la venta | Congela la tasa en Bs., descuenta stock y registra el kardex en una transacción. | flujo-venta | aprueba |
| v5 | Genera Nota de despacho | El PDF se guarda en la base de datos. Se ve en vista previa y se descarga. | flujo-venta | nota |

@callout id=sin-iva level=note title="Sin IVA"
| La panificadora no cobra IVA. El cálculo ignora la tasa del producto y las ventas anteriores conservan el IVA que ya tenían. |

## ¿Qué datos guarda la base? {#datos}

@erd id=modelo-datos title="Núcleo del modelo de datos"
| entity levels | Niveles de crédito |
| entity clients | Clientes |
| entity sales | Ventas |
| entity items | Líneas de venta |
| entity products | Productos |
| levels.id | uuid | pk |
| clients.id | uuid | pk |
| clients.level_id | uuid | fk | levels.id |
| sales.id | uuid | pk |
| sales.client_id | uuid | fk | clients.id |
| items.id | uuid | pk |
| items.sale_id | uuid | fk | sales.id |
| items.product_id | uuid | fk | products.id |
| products.id | uuid | pk |
| clients > levels | many:one | nivel opcional |
| sales > clients | many:one | |
| items > sales | many:one | |
| items > products | many:one | |

@callout id=nota-erd level=note title="Qué se omitió"
| Por legibilidad faltan usuarios, notas, devoluciones, notificaciones y otras tablas. El modelo completo tiene 19 tablas: las 15 originales, las 2 de alertas de pago y, nuevas, `push_subscriptions` y `password_reset_tokens`.[](source:ctx-2026-12-30) |

## ¿Cómo llega un cambio a producción? {#despliegue}

@workflow id=flujo-ci title="Del código a Railway"
| pr | Pull request a main | external |
| be | Pruebas del backend | backend |
| fe | Tipos y build del frontend | frontend |
| e2e | Pruebas Playwright | backend |
| ok | ¿Todo en verde? | backend |
| deploy | Railway despliega | external |
| stop | No hay deploy | external |
| pr > be | |
| pr > fe | |
| be > e2e | |
| fe > e2e | |
| e2e > ok | |
| ok > deploy | sí | emphasis |
| ok > stop | no | dashed |

@steps id=pasos-ci
| c1 | Pruebas del backend | Tipos, 44 pruebas (3 de ellas de push y 10 de contraseñas) y build. | flujo-ci | be |
| c2 | Pruebas Playwright | Base nueva, migraciones, semilla y datos demo. 51 pruebas en escritorio y móvil; las 2 de push se omiten sin claves VAPID. | flujo-ci | e2e |
| c3 | Railway despliega | Con "Wait for CI" activo, espera a que el workflow termine en verde. | flujo-ci | deploy |

@facts id=reglas-railway
| Servicios | PostgreSQL, backend y frontend en un solo proyecto |
| Enlace interno | El frontend usa `API_URL` por la red privada de Railway |
| Réplicas | Una sola: el programador de alertas y los límites viven en memoria |
| Hora | `TZ=America/Caracas` para que las alertas salgan a la hora local |

## ¿Qué falta comprobar antes de usarlo con datos reales? {#pendientes}

@callout id=sin-verificar level=open-question title="Aún sin verificar"
| El primer run real de GitHub Actions todavía no corrió: se simuló en local con una base nueva. |
| El visor de PDF, la instalación como app y los avisos push no se probaron en un celular real.
| El correo de Resend y el envío real de push no se probaron: solo el flujo con el enlace del log del backend y simulaciones. |

- [ ] Definir una `SEED_DEFAULT_PASSWORD` fuerte en Railway antes del primer arranque.
- [ ] Crear la API key de Resend y poner `RESEND_API_KEY`, `RESEND_FROM` y `FRONTEND_URL` en el backend; verificar un dominio para enviar a cualquier correo.
- [ ] Reemplazar los correos sembrados (`@panificadora-santacruz.local`, no existen) por correos reales con el botón Editar.
- [ ] Generar las claves VAPID (`npx web-push generate-vapid-keys`) y ponerlas en el backend para activar los avisos push.
- [ ] Probar en un Android y un iPhone: instalar la app, apagar los datos y activar un aviso.
- [ ] Hacer push de `gab`, abrir el PR a `main` y confirmar que `backend`, `frontend` y `e2e` pasan.
- [ ] Exigir esos tres checks en la protección de la rama `main`.
- [ ] Activar "Wait for CI" en los servicios `backend` y `frontend` de Railway.
- [ ] Configurar volumen en `/app/storage` o un bucket S3 para las capturas de pago.
- [ ] Abrir una Nota de despacho en un celular real y revisar el zoom.
