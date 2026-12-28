# Bitácora de creación y cambios — Orbint

**Proyecto:** Orbint — control diario de caja con Dot  
**Bitácora reconstruida:** 28 de diciembre de 2026  
**Fuente:** historial de Git y solicitudes registradas durante el desarrollo

> Esta bitácora resume las etapas y decisiones principales conocidas. No pretende reproducir literalmente cada mensaje ni cada cambio menor.

## Objetivo

Crear una aplicación sencilla para que el negocio registre entradas y salidas, lleve cuentas por cobrar y pagar, consulte sus datos con Dot y descargue respaldos compatibles con Excel. La aplicación debía poder instalarse en computadora y teléfono, ser fácil de usar y mantener los registros de caja localmente.

## Etapas del desarrollo

### 1. Control de caja y libro de Excel — 19–20 de diciembre

- Se inició el repositorio y se creó la aplicación web instalable Orbint.
- Se prepararon las funciones para registrar entradas y salidas con descripción, monto, fecha y medio de pago.
- Se añadieron resumen de caja, movimientos recientes, exportación CSV y descarga de una copia actualizada del libro Excel.
- Se preparó el paquete de Windows y las instrucciones para abrir Orbint en computadora y teléfono.
- Se agregó el dictado de voz como alternativa a escribir. El usuario revisa la transcripción antes de registrar; el reconocimiento puede ser procesado por el servicio del navegador.

### 2. Dot local — 28 de diciembre

- Se incorporó el chat Dot para consultar movimientos usando reglas locales sencillas.
- Se priorizó que las consultas pudieran ejecutarse en el dispositivo y sin enviar los movimientos a un servicio de IA.
- Se agregaron consultas de entradas, salidas, balance, períodos y movimientos recientes.
- Se aclaró que Dot local no es un modelo generativo y solo responde a las consultas que reconoce.

### 3. Créditos, liquidación y recordatorios — 28 de diciembre

- Se añadieron las frases “di a crédito” para preparar cuentas por cobrar y “me dieron a crédito” para cuentas por pagar.
- Los créditos se guardan por separado del saldo de caja, con contraparte, concepto, monto y vencimiento.
- Se incorporaron recordatorios configurables en minutos, horas, días, semanas o una fecha elegida en calendario.
- Al marcar un crédito como cobrado o pagado, Orbint registra el movimiento correspondiente en caja y evita contabilizarlo dos veces.
- Se agregó la descarga de eventos `.ics` para que la persona usuaria pueda aceptar el recordatorio en el calendario del teléfono. Si un crédito se liquida antes, el evento importado debe borrarse manualmente del calendario.

### 4. Consultas de Dot y lenguaje natural — 28 de diciembre

- Se corrigieron preguntas como “¿A quién le debo?”, “¿Quién me debe?” y sus variantes plurales, para consultar los créditos pendientes correctos en lugar de resumir los movimientos del día.
- Se añadieron botones de preguntas rápidas para deudas, balance, entradas y salidas.
- Se amplió la interpretación de preguntas locales y se agregó contexto limitado para seguimientos como “¿y ayer?”, “¿y esta semana?” y “¿y el mes pasado?” después de una consulta de caja.
- El balance sin período calcula el total registrado; una pregunta que especifica una fecha o período calcula solo ese período.

### 5. Confirmación y respaldo antes de borrar — 28 de diciembre

- Se protegió el comando “borra todo” y “borra movimientos”.
- Antes de borrar movimientos de caja, Orbint prepara y descarga un Excel de respaldo y solicita una segunda confirmación.
- Si no se puede generar el respaldo, no se borran los movimientos.
- El flujo conserva los créditos y no borra la configuración restante del navegador.

### 6. Evaluación de IA generativa y decisión de volver a lo local — 28 de diciembre

- Se exploró una conexión opcional a OpenAI mediante un Worker de Cloudflare, con configuración de secretos y controles de origen.
- Al conocer el posible costo de uso de la API, la persona usuaria decidió no pagar y pidió quitar esa opción.
- Se eliminó del Orbint publicado la interfaz de conexión, el código del Worker y la solicitud de datos a OpenAI.
- La versión actual de Dot funciona localmente, sin conexión a OpenAI ni cargos de IA. La cuenta, el Worker o la clave que alguien haya creado directamente en servicios externos no pueden eliminarse desde Orbint; deben revocarse o borrarse allí por separado.

## Estado actual de Dot

Dot es un asistente local basado en reglas, no una IA generativa. Puede responder preguntas frecuentes sobre los movimientos y los créditos que estén guardados en este dispositivo. Puede reconocer algunas preguntas de seguimiento, pero no entiende cualquier tema como una IA abierta. No modifica ni liquida registros.

Las preguntas y respuestas de Dot se calculan localmente. El dictado de voz es una excepción: el navegador puede enviar el audio a su proveedor de reconocimiento. Los datos no se sincronizan automáticamente entre teléfono y computadora.

## Datos, Excel y respaldos

- Los movimientos y créditos se guardan al registrarlos en el almacenamiento local del navegador.
- El libro descargado es una copia y no se actualiza automáticamente cuando Orbint cambia.
- Para guardar una copia manual, se usa “Descargar Excel actualizado” o la exportación CSV.
- Antes del borrado masivo de caja, la aplicación obliga a descargar un Excel de respaldo.
- El libro de Excel tiene un límite de 2,000 movimientos; CSV permite exportar los registros fuera de ese límite.

## Pruebas y publicación

Durante los cambios se ejecutaron comprobaciones de sintaxis de JavaScript, pruebas dirigidas de las consultas locales de Dot, verificación de la interfaz, validación del paquete ZIP y revisión del contenido del archivo de Excel generado. Los despliegues de GitHub Pages se verificaron mediante el workflow del repositorio.

La publicación más reciente registrada en esta bitácora incluye el contexto local para preguntas de seguimiento. La versión pública puede abrirse en:

<https://elvaflores202230652-cyber.github.io/orbint/>

## Historial de versiones de Git

| Commit | Cambio |
|---|---|
| `39fec4d` | Inicio del repositorio |
| `80d372e` | Publicación de Orbint como aplicación web instalable |
| `89b6435` | Habilitación del workflow de GitHub Pages |
| `931d669` | Incorporación del chat local de Dot |
| `bcc95dd` | Seguimiento de créditos y recordatorios locales |
| `92610ca` | Registro en caja al liquidar un crédito |
| `4aea580` | Descarga de recordatorios `.ics` para calendario |
| `098a81a` | Aclaración de la opción de calendario para meses/fechas |
| `b2fd06f` | Corrección de preguntas de Dot sobre deudas |
| `4002459` | Prueba temporal de conexión segura a IA generativa |
| `0fbd061` | Respaldo Excel y confirmación antes de borrar movimientos |
| `07e1155` | Eliminación de la conexión de pago y regreso a Dot local |
| `84c6cbe` | Preguntas rápidas y más expresiones reconocidas por Dot |
| `bae61e7` | Soporte para preguntas plurales sobre dinero adeudado |
| `ff9a46b` | Contexto local para preguntas de seguimiento |

