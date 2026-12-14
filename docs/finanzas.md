# Motor financiero

## Alcance y convenciones

Método francés vencido ordinario con cuota final opcional. Períodos de 30 días, año de 360 días y 12 pagos por año. El plazo N incluye la gracia total y parcial. La cuota final, si existe, se liquida en N+1. La moneda se mantiene en toda la operación; no se aplica conversión cambiaria.

El motor recibe porcentajes en puntos porcentuales (15 representa 15%) y los convierte a decimales. El cronograma presenta gastos y pagos positivos y el flujo del deudor con signo negativo al pagar. El desembolso es positivo. No se redondea durante el cálculo, salvo el cierre exacto del capital en la última cuota regular; la presentación muestra dos decimales.

## 1. Variables

| Símbolo          | Definición                          | Unidad         |
| ---------------- | ----------------------------------- | -------------- |
| PV               | Precio del vehículo                 | PEN o USD      |
| pCI              | Porcentaje de cuota inicial         | Decimal        |
| pCF              | Porcentaje de cuota final           | Decimal        |
| C                | Gastos iniciales financiados        | Moneda         |
| P                | Préstamo contractual según modelo   | Moneda         |
| N                | Plazo mensual, incluye gracia       | Meses          |
| Gt, Gp           | Gracia total y parcial              | Meses          |
| m                | Capitalizaciones anuales de la TNA  | 12 o 360       |
| s                | Desgravamen mensual sobre saldo     | Decimal        |
| q                | Seguro vehicular anual sobre precio | Decimal        |
| GPS, portes, adm | Gastos periódicos                   | Moneda por mes |
| COK              | Costo de oportunidad anual          | Decimal        |

Restricciones: PV positivo, plazo entero de 1 a 120, gracias enteras no negativas con Gt + Gp < N, pCI + pCF < 1, tasas y gastos no negativos. Los límites técnicos del motor no equivalen a límites regulatorios.

## 2. Conversión de tasas

Cuando se ingresa TNA:

$$
TEA=\left(1+\frac{TNA}{m}\right)^m-1
$$

Cuando se ingresa TEA, no se vuelve a capitalizar.

$$
i=TEM=(1+TEA)^{30/360}-1
$$

$$
k=COK_m=(1+COK)^{1/12}-1,\qquad j=i+s
$$

La tasa combinada j corresponde al modelo de referencia, que nivela interés y desgravamen dentro de la cuota regular. No es una TEA bancaria adicional.

## 3. Capitales y cuota final

$$
CI=PV\cdot pCI,\quad CF=PV\cdot pCF,\quad P=PV-CI+C
$$

$$
L=\begin{cases}N+1&CF>0\\N&CF=0\end{cases}
$$

$$
B_0=\frac{CF}{(1+j)^L},\qquad S_0=P-B_0
$$

B es el saldo reservado para la cuota final y S es el saldo regular. La primera fila de caja t=0 registra F0=P. El desembolso del modelo incluye C; para un producto real puede ser necesario descontar gastos no recibidos y revisar qué integra la TCEA.

## 4. Seguros y gastos

$$
I_t=iS_{t-1},\quad D_t=sS_{t-1}
$$

$$
I^B_t=iB_{t-1},\quad D^B_t=sB_{t-1}
$$

$$
E=\frac{PV\cdot q}{12}+GPS+portes+adm
$$

El seguro vehicular se calcula sobre el precio del vehículo, no sobre el saldo. Los gastos se aplican a todos los períodos emitidos, incluido el pago final si existe. Ingresarlos no implica que sean legalmente exigibles.

## 5. Cronograma regular

### Gracia total (T)

No se amortiza capital. El interés regular se capitaliza, y el desgravamen regular y los gastos sí se cobran.

$$
A_t=0,\quad S_t=S_{t-1}+I_t,\quad Pago_t=D_t+E
$$

### Gracia parcial (P)

No se amortiza capital ni se capitaliza interés regular.

$$
A_t=0,\quad S_t=S_{t-1},\quad Pago_t=I_t+D_t+E
$$

### Período ordinario (S)

Sea Sg el saldo al concluir las gracias y n=N-Gt-Gp el número de cuotas ordinarias.

$$
R=\begin{cases}\frac{S_gj}{1-(1+j)^{-n}}&j>0\\\frac{S_g}{n}&j=0\end{cases}
$$

$$
A_t=R-I_t-D_t,\quad S_t=S_{t-1}-A_t,\quad Pago_t=R+E
$$

La última amortización regular se fija al saldo pendiente para eliminar residuos numéricos.

## 6. Cronograma del balón

En cada período previo al último, el interés y desgravamen del balón se acumulan en su saldo:

$$
B_t=B_{t-1}+I^B_t+D^B_t=B_{t-1}(1+j)
$$

En L=N+1 se paga todo el saldo acumulado:

$$
Pago_L=B_{L-1}(1+j)+E=CF+E,\qquad B_L=0
$$

Si CF=0, todos los componentes del balón son cero y no se genera una cuota adicional.

## 7. Flujos, VAN, TIR y TCEA

$$
F_0=P,\qquad F_t=-Pago_t
$$

$$
VAN(k)=\sum_{t=0}^{L}\frac{F_t}{(1+k)^t}
$$

La TIR mensual es la raíz de:

$$
0=\sum_{t=0}^{L}\frac{F_t}{(1+TIR)^t}
$$

Se utiliza bisección con intervalo acotado. Para este patrón de flujos (un desembolso positivo y pagos negativos), el VAN es creciente respecto de la tasa y la raíz es única cuando existe. Se amplía el límite superior y se realizan 160 iteraciones.

$$
TCEA=(1+TIR)^{12}-1
$$

Un VAN positivo o negativo depende del COK elegido y la perspectiva del deudor. No constituye por sí solo una recomendación de contratación.

## 8. Conciliación

La conciliación de caja suma cuotas regulares, intereses pagados en gracia parcial, desgravamen fuera de cuota, pago del balón y gastos periódicos. La conciliación económica separa el principal y todos los costos generados:

$$
Total=\sum_{t=1}^{L}Pago_t=P+\sum(I_t+I^B_t)+\sum(D_t+D^B_t)+LE
$$

La amortización regular puede incluir intereses previamente capitalizados. El balón incluye intereses y seguros acumulados; ninguno debe sumarse dos veces. El total con cuota inicial es Total+CI.

## 9. Ejemplo completo

Precio S/ 16000; inicial 20%; final 40%; 36 meses; TNA 15% diaria; 3 meses de gracia total y 3 parcial; costos iniciales S/ 175; desgravamen mensual 0.049%; seguro anual 0.3%; GPS 20, portes 3.5, administración 3.5; COK 50%.

| Resultado                                           |       Valor |
| --------------------------------------------------- | ----------: |
| Cuota inicial                                       |  S/ 3200.00 |
| Capital del vehículo                                | S/ 12800.00 |
| Préstamo                                            | S/ 12975.00 |
| TEA                                                 |    16.1798% |
| TEM                                                 |     1.2576% |
| Valor presente del balón                            |  S/ 3959.01 |
| Saldo regular inicial                               |  S/ 9015.99 |
| Seguro vehicular mensual                            |     S/ 4.00 |
| Otros gastos por período (incluye seguro vehicular) |    S/ 31.00 |
| Cuota ordinaria con desgravamen                     |   S/ 379.16 |
| Pago mensual ordinario                              |   S/ 410.16 |
| Cuota final                                         |  S/ 6400.00 |
| Último pago                                         |  S/ 6431.00 |
| TIR mensual                                         |     1.5862% |
| TCEA estimada                                       |    20.7856% |
| VAN                                                 |  S/ 4436.18 |
| Total de pagos del crédito                          | S/ 19302.08 |
| Total incluyendo cuota inicial                      | S/ 22502.08 |

Período 1: interés regular 113.38, desgravamen regular 4.42; pago 35.42 y saldo regular 9129.37. El interés capitalizado no se cobra dos veces. Los meses 1 a 3 son T, 4 a 6 P, 7 a 36 S y el mes 37 B.

## 10. Correspondencia con el código

- `packages/financial-engine/index.mjs`: función calculate, con comentarios sobre conversiones, capitales, gracia, anualidad, flujos, bisección y conciliación.
- `packages/financial-rules-pe/index.mjs`: validación de parámetros y política de cálculo.
- `tests/financial/compare.mjs`: comparación diferencial con una referencia externa.
- `tests/financial/comparison-results.json`: 129 escenarios y 134787 comprobaciones, sin diferencias fuera de tolerancia.

## 11. Fuentes y alcance normativo

- [Repositorio de referencia, motor en commit d0246cb7](https://github.com/K3VB0/motor-credito-vehicular/blob/d0246cb76740cc4c8a81d949bcd0359b8c5004f3/src/lib/motor-financiero.js).
- [SBS: aprende sobre créditos](https://www.sbs.gob.pe/usuarios/aprende-con-la-sbs/aprende-sobre-creditos).
- [BBVA: simulador y fórmulas de crédito vehicular](https://www.bbva.pe/personas/productos/prestamos/credito-vehicular/prestamo-para-autos/simulador-prestamo-para-autos.html).
- [Scotiabank: documentación y preguntas frecuentes](https://www.scotiabank.com.pe/Personas/Prestamos/Creditos/Vehicular).

Las fuentes externas sirven para contrastar conceptos, no para afirmar equivalencia con sus productos. No se dispone de la rúbrica ni del Excel original. Se mantiene la metodología de referencia, no un producto regulado certificado. No se implementan prepagos, calendario de días reales, conversión de monedas, aprobación crediticia ni redondeo contractual.
