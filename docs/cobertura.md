# Cobertura funcional

Comparación con el commit d0246cb7 del [repositorio original](https://github.com/K3VB0/motor-credito-vehicular). No se dispone del enunciado o rúbrica original.

| Funcionalidad del original                   | Implementación en Vía Motor                                                                   |
| -------------------------------------------- | --------------------------------------------------------------------------------------------- |
| Autenticación y perfiles                     | Registro, login, sesión, cambio de contraseña, cuenta                                         |
| CRUD de clientes                             | Área de gestión privada, DNI, contacto, ingresos y empleador                                  |
| CRUD de vehículos                            | Inventario privado, marca, modelo, año, versión, color, placa, precio, moneda, disponibilidad |
| Relación cliente, vehículo y cotización      | Claves foráneas opcionales, validación de propiedad                                           |
| Cuatro casos de ejemplo                      | Selector de ejemplos en simulador                                                             |
| TEA, TNA, capitalización                     | Motor y formulario                                                                            |
| Cuota inicial, final, gracias, gastos y COK  | Motor y formulario                                                                            |
| Cronograma con dos saldos y flujo t=0        | Vista completa y CSV, saldo de desembolso reconstruido                                        |
| VAN, TIR, TCEA                               | Motor, desglose y documentación                                                               |
| Totales de seguros, intereses y conciliación | Detalle del financiamiento                                                                    |
| Historial, reabrir, actualizar y eliminar    | Mis cotizaciones                                                                              |
| Roles declarados en esquema original         | Espacio de gestión aislado por cuenta; no roles globales                                      |
| Tema oscuro                                  | No implementado; identidad visual clara única                                                 |
| Supabase y Vercel                            | Alternativa local Node.js y SQLite, sin despliegue público                                    |

Funciones adicionales: showroom fotográfico, favoritos, comparación en misma moneda, impresión, exportación CSV, centro de ayuda con MathML, persistencia transaccional, pruebas automatizadas y capturas de navegador.

La comparación numérica verifica el motor de referencia, no el Excel original. Las convenciones mensuales se mantienen; no se implementan calendarios o frecuencias distintos de 30/360. La aplicación no calcula pagos anticipados ni realiza operaciones de crédito reales.
