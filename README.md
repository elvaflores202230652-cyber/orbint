# Orbint

Aplicación web instalable para registrar entradas y salidas de caja con Dot.

## Uso

Abre el sitio de Orbint en un navegador compatible. En Chrome para Android, abre el menú y selecciona **Instalar aplicación** o **Añadir a pantalla de inicio**. En iPhone, abre el sitio en Safari, pulsa **Compartir** y luego **Añadir a pantalla de inicio**.

Pulsa **Hablar** para dictar un movimiento; revisa el texto y confirma con **Registrar**. El navegador puede enviar el audio a su proveedor de reconocimiento de voz.

Dot puede responder en modo local, con reglas sencillas, o conectarse a una IA generativa de OpenAI mediante el Worker seguro incluido en `dot-api/`. El modo local no envía datos. Para usar IA generativa, primero configura el Worker y luego abre **Conectar la IA de Dot** en el chat de Orbint.

## Conectar la IA generativa de Dot

La conexión es opcional y todavía no estará activa hasta que configures tu propio Worker y tu cuenta de OpenAI. Necesitas una cuenta de Cloudflare Workers y una cuenta de OpenAI API con facturación configurada. No compartas ninguna clave en GitHub, en el chat ni en el formulario de Orbint.

1. En Cloudflare, crea un Worker llamado `orbint-dot-api` y pega el contenido de `dot-api/worker.mjs` en el editor. Despliega el Worker.
2. En la configuración del Worker, añade estos **Secrets**:
   - `OPENAI_API_KEY`: tu clave privada de OpenAI API.
   - `DOT_ACCESS_TOKEN`: un código aleatorio privado de al menos 32 caracteres. Guárdalo para ingresarlo también en Orbint.
3. Añade estas variables de texto si no aparecen ya: `ALLOWED_ORIGINS` con `https://elvaflores202230652-cyber.github.io,http://127.0.0.1:8765,http://localhost:8765,http://127.0.0.1:8000,http://localhost:8000`, y `OPENAI_MODEL` con `gpt-4o-mini`. Guarda y vuelve a desplegar.
4. Copia la dirección HTTPS del Worker (termina en `workers.dev`). En Orbint, abre el chat, despliega **Conectar la IA de Dot**, ingresa la URL y el mismo `DOT_ACCESS_TOKEN`, y pulsa **Guardar conexión**.
5. Envía una pregunta para comprobar la conexión. Si no responde, revisa los secretos, los orígenes permitidos, los límites/facturación de OpenAI y la consola de Cloudflare.

La clave de OpenAI permanece como secreto en Cloudflare; Orbint solo guarda el código de acceso del Worker en el almacenamiento local de ese navegador. Al conectar Dot, se envían a OpenAI tu pregunta, hasta 12 mensajes previos, totales de caja, agregados mensuales de hasta 24 meses, hasta 50 movimientos recientes y hasta 200 créditos pendientes. No se envían los demás movimientos individuales. El Worker no registra las solicitudes y pide a OpenAI `store: false`; aun así, revisa las condiciones de privacidad y retención del proveedor. Dot solo analiza y sugiere: no puede modificar ni liquidar registros. Protege el código de acceso y rótalo en Cloudflare si lo pierdes; puedes limitar solicitudes adicionales con las reglas de Cloudflare.

## Créditos y recordatorios

- `di a crédito 250 venta` prepara una cuenta por cobrar.
- `me dieron a crédito 400 compra` prepara una cuenta por pagar.
- Completa el cliente/proveedor, concepto y monto, y elige un intervalo en minutos, horas, días o semanas; para meses o una fecha concreta, usa el calendario.
- Los créditos quedan separados del saldo de caja hasta liquidarlos. Al marcarlos como cobrados o pagados, Orbint crea también el movimiento correspondiente en caja.
- Los recordatorios aparecen mientras Orbint está abierto. Para recibir un aviso con Orbint cerrada, pulsa **Descargar .ics** en el crédito pendiente, abre el archivo descargado y confirma añadir el evento al calendario. En el teléfono, usa la app Archivos/Descargas para abrirlo y selecciona tu app de calendario si te lo pide.
- El evento de calendario no incluye el monto, el nombre del cliente/proveedor ni el concepto. Si liquidas el crédito antes de su fecha, elimina manualmente ese evento del calendario: Orbint no puede cancelar eventos que ya importaste.
- Puedes activar las notificaciones del navegador como alternativa mientras Orbint esté abierta.
- Si escribes o dictas “borra todo” o “borra movimientos”, Orbint no borra de inmediato: abre una confirmación, genera y descarga primero un Excel de respaldo de la caja y luego exige una segunda confirmación. Si el Excel no se puede generar, conserva los movimientos. Este flujo borra solo movimientos de caja; no borra créditos ni la configuración de Dot.
- Dot puede consultar los créditos pendientes. Puedes exportarlos con **Descargar créditos CSV**. Esos datos permanecen localmente en el dispositivo mientras no conectes la IA en la nube.

## Datos y privacidad

Los movimientos se guardan en el almacenamiento local del navegador y no se envían a este repositorio ni se sincronizan entre dispositivos. El chat funciona localmente hasta que configures explícitamente la IA en la nube. El dictado de voz puede procesarse mediante el servicio del navegador. La app puede descargar una copia del libro de Excel con movimientos en la hoja `MOVIMIENTOS CAJA`; el archivo descargado no se mantiene sincronizado.

Este repositorio es público y contiene únicamente los archivos de la aplicación y su plantilla vacía de Excel. No contiene registros de caja.
