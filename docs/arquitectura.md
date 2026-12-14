# Arquitectura y diagramas

## Flujo de una operación

```mermaid
flowchart TD
 A[Inicio] --> B[Seleccionar vehículo o ingresar precio]
 B --> C[Configurar condiciones y cliente opcional]
 C --> D{Parámetros válidos}
 D -->|No| E[Mostrar error]
 E --> C
 D -->|Sí| F[Calcular tasas y capitales]
 F --> G[Generar cronograma y flujos]
 G --> H[Calcular VAN, TIR y TCEA]
 H --> I[Mostrar resultados y conciliación]
 I --> J{Guardar}
 J -->|No| K[Consultar, imprimir o exportar]
 J -->|Sí| L{Sesión válida}
 L -->|No| M[Iniciar sesión o registrarse]
 M --> C
 L -->|Sí| N[Validar propiedad de cliente y vehículo]
 N --> O[Recalcular en servidor]
 O --> P[Guardar cotización y cuotas en transacción]
 P --> Q[Historial y comparación]
```

## Flujo del motor

```mermaid
flowchart TD
 A[Entradas y validación] --> B[Conversión TNA a TEA y TEM]
 B --> C[Calcular P, CI, CF y VP del balón]
 C --> D[Separar saldos y registrar F0]
 D --> E[Período t igual a 1]
 E --> F{Tipo de período}
 F -->|T| G[Capitalizar interés regular]
 F -->|P| H[Pagar interés sin amortizar]
 F -->|S| I[Calcular PMT y amortizar]
 F -->|B| J[Pagar saldo del balón]
 G --> K[Seguros, gastos y actualización de saldos]
 H --> K
 I --> K
 J --> K
 K --> L[Registrar pago y flujo negativo]
 L --> M{Último período}
 M -->|No| N[Incrementar t]
 N --> F
 M -->|Sí| O[Calcular VAN y TIR por bisección]
 O --> P[Anualizar TCEA y conciliar]
 P --> Q[Retornar resultado]
```

## Modelo relacional

```mermaid
erDiagram
 USERS ||--o{ SESSIONS : posee
 USERS ||--o{ CUSTOMERS : administra
 USERS o|--o{ VEHICLES : administra
 USERS ||--o{ QUOTES : guarda
 USERS ||--o{ FAVORITES : guarda
 VEHICLES ||--o{ FAVORITES : referencia
 VEHICLES o|--o{ QUOTES : corresponde
 CUSTOMERS o|--o{ QUOTES : asociado
 QUOTES ||--o{ INSTALLMENTS : contiene
 USERS {
  text id PK
  text email UK
  text password
 }
 CUSTOMERS {
  text id PK
  text user_id FK
  text dni
  text details
 }
 VEHICLES {
  text id PK
  text owner_id FK
  text details
 }
 QUOTES {
  text id PK
  text user_id FK
  text car FK
  text customer_id FK
  text input
  text result
 }
 INSTALLMENTS {
  text quote_id PK,FK
  int period PK
  text details
 }
```

Los vehículos del catálogo público tienen owner_id nulo. Los vehículos privados y clientes solo se consultan y modifican por su propietario. Una cotización puede no tener cliente ni vehículo asociado. Eliminar un cliente desvincula su identificador; un vehículo con cotizaciones no se elimina, sino que puede marcarse no disponible. Eliminar una cotización elimina sus cuotas por cascada. Las entradas y resultados se guardan como instantáneas JSON; las cuotas se guardan además como filas relacionadas. El período cero se reconstruye a partir del desembolso almacenado.

## Seguridad y límites

Autenticación por contraseña con scrypt y sal aleatoria. Tokens de sesión aleatorios, hash SHA-256 en SQLite, cookies HttpOnly y SameSite Strict, expiración, invalidación al cambiar contraseña, rate limit, validación de origen y política CSP. Las consultas SQL parametrizan valores y verifican la propiedad del registro. El servidor se ejecuta en loopback. No hay roles globales de administrador ni autorización bancaria; el área de gestión es privada para cada cuenta.

SQLite no cifra automáticamente los datos en disco. No registrar datos personales reales para una presentación; utilizar datos sintéticos. Un despliegue público requiere HTTPS, controles de acceso y privacidad adicionales, gestión de copias de seguridad, recuperación de cuentas y auditoría de seguridad.
