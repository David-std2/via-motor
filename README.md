<div align="center">

# Vía Motor

**Catálogo vehicular y simulación de financiamiento**

Trabajo final de Finanzas e Ingeniería Económica (SI642), UPC.

[Funcionalidades](#funcionalidades) | [Motor financiero](#motor-financiero) | [Instalación](#instalación) | [Documentación](#documentación)

</div>

[![Página principal de Vía Motor](docs/screenshots/inicio.png)](docs/screenshots/inicio.png)

Vía Motor permite explorar vehículos, configurar un crédito convencional o Compra Inteligente y comparar sus costos. Integra un motor financiero independiente, cuentas de usuario y un espacio de gestión para clientes, vehículos y cotizaciones.

## Funcionalidades

| Módulo              | Capacidades                                                                                  |
| ------------------- | -------------------------------------------------------------------------------------------- |
| Catálogo            | Fotografías, fichas, búsqueda, filtros y favoritos.                                          |
| Financiamiento      | Soles y dólares, TEA, TNA, cuota inicial y final, períodos de gracia, seguros y gastos.      |
| Análisis financiero | VAN, TIR, TCEA estimada, conciliación, comparación de créditos y exportación de cronogramas. |
| Gestión             | Registro y edición de clientes y vehículos, historial y cotizaciones vinculadas.             |
| Cuenta              | Autenticación, cambio de contraseña y persistencia privada de datos.                         |

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/screenshots/catalogo.png"><img src="docs/screenshots/catalogo.png" alt="Catálogo de vehículos" width="100%"></a>
      <sub><b>Catálogo de vehículos</b></sub>
    </td>
    <td width="50%" align="center">
      <a href="docs/screenshots/financiamiento.png"><img src="docs/screenshots/financiamiento.png" alt="Simulador de crédito" width="100%"></a>
      <sub><b>Simulador de financiamiento</b></sub>
    </td>
  </tr>
</table>

## Motor financiero

Implementación del método francés vencido con base 30/360 y cuota final opcional. Se calcula el cronograma de amortización completo, separando el capital regular del valor presente del balón, los intereses, el desgravamen y los gastos periódicos.

[![Cronograma de amortización y pagos](docs/screenshots/cronograma-pagos.png)](docs/screenshots/cronograma-pagos.png)

<sub>Vista de pagos del caso de referencia: 36 meses, seis períodos de gracia y una cuota final. El detalle completo contiene 20 columnas, el desembolso inicial y los flujos del crédito.</sub>

[Ver cronograma detallado a resolución completa](docs/screenshots/cronograma-ampliado.png) | [Ver conciliación financiera](docs/screenshots/cronograma.png)

<table>
  <tr>
    <td width="50%" align="center">
      <a href="docs/screenshots/comparacion.png"><img src="docs/screenshots/comparacion.png" alt="Comparación de créditos" width="100%"></a>
      <sub><b>Comparación de alternativas</b></sub>
    </td>
    <td width="50%" align="center">
      <a href="docs/screenshots/formulas.png"><img src="docs/screenshots/formulas.png" alt="Metodología y fórmulas" width="100%"></a>
      <sub><b>Metodología de cálculo</b></sub>
    </td>
  </tr>
</table>

La [documentación financiera](docs/finanzas.md) desarrolla las ecuaciones, las convenciones de signos, los períodos de gracia, la cuota balón y un caso resuelto.

## Arquitectura

Frontend en JavaScript, HTML, CSS y MathML; servidor HTTP en Node.js y persistencia en SQLite. El motor se ejecuta en el servidor y se mantiene independiente de la interfaz.

| Directorio                    | Responsabilidad                                |
| ----------------------------- | ---------------------------------------------- |
| `apps/web/public`             | Interfaz, navegación y ayuda                   |
| `apps/web/src`                | API, autenticación y persistencia              |
| `packages/financial-engine`   | Cálculo financiero                             |
| `packages/financial-rules-pe` | Parámetros y validaciones del modelo           |
| `packages/design-system`      | Estilos compartidos                            |
| `assets`                      | Fotografías y atribuciones                     |
| `tests`                       | Validación financiera, integración y navegador |
| `docs`                        | Documentación y capturas                       |

La base de datos relaciona usuarios, sesiones, clientes, vehículos, favoritos, cotizaciones y cuotas. Las cotizaciones se recalculan en el servidor y se guardan mediante transacciones. Las contraseñas se protegen con scrypt y sal aleatoria; las sesiones utilizan tokens almacenados como hashes.

[Modelo relacional y diagramas de flujo](docs/arquitectura.md)

## Instalación

Requiere Node.js 22.13 o superior y npm.

```bash
npm ci
npm start
```

Abre [http://localhost:4173](http://localhost:4173). SQLite crea automáticamente `data/via.sqlite`. Registra una cuenta desde la aplicación para guardar cotizaciones y acceder al área de gestión.

## Pruebas

| Validación                        | Resultado registrado |
| --------------------------------- | -------------------: |
| Pruebas unitarias e integración   |                  9/9 |
| Escenarios financieros comparados |                  129 |
| Comprobaciones numéricas          |              134,787 |
| Diferencias fuera de tolerancia   |                    0 |

```bash
npm test
npm run test:browser
npm run format:check
```

Las pruebas de navegador utilizan Microsoft Edge (ruta configurable mediante `EDGE_PATH`). Para formatear el código, ejecuta `npm run format`.

La [comparación financiera](tests/financial/comparison-results.json) conserva los resultados contra el motor de referencia del commit `d0246cb7`. Puede repetirse con una copia externa autorizada:

```bash
npm run compare -- "ruta/al/motor-original.mjs"
```

## Documentación

- [Motor financiero y fórmulas](docs/finanzas.md)
- [Arquitectura y diagramas](docs/arquitectura.md)
- [Cobertura funcional](docs/cobertura.md)
- [Galería complementaria](docs/galeria.md)
- [Procedencia y licencias de fotografías](assets/sources.json)

Los precios y resultados son estimados. El modelo sigue las convenciones del motor de referencia; no se ha contrastado directamente con el Excel original ni certificado su adecuación a un producto bancario.
