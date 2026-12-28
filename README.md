# Orbint

Aplicación web instalable para registrar entradas y salidas de caja con Dot.

## Uso

Abre el sitio de Orbint en un navegador compatible. En Chrome para Android, abre el menú y selecciona **Instalar aplicación** o **Añadir a pantalla de inicio**. En iPhone, abre el sitio en Safari, pulsa **Compartir** y luego **Añadir a pantalla de inicio**.

Pulsa **Hablar** para dictar un movimiento; revisa el texto y confirma con **Registrar**. El navegador puede enviar el audio a su proveedor de reconocimiento de voz.

Dot responde con reglas locales sencillas y no requiere una cuenta, conexión a OpenAI ni pagos. En el chat hay preguntas rápidas y también puedes escribir **“¿A quién le debo?”**, **“¿Quién me debe?”**, **“¿Cuál es mi balance?”**, **“¿Cuánto entró hoy?”** y **“¿Cuánto salió esta semana?”**. Después de una consulta de entradas, salidas, balance o movimientos, puedes hacer una pregunta de seguimiento como **“¿y ayer?”**, **“¿y esta semana?”** o **“¿y el mes pasado?”** y Dot conserva el tema de la pregunta anterior. El balance sin período usa todos los movimientos registrados; si especificas un período, limita el cálculo a ese período. Para los créditos usa las cuentas pendientes guardadas en este dispositivo. Las preguntas y respuestas locales no se mandan a ningún servicio.

## Créditos y recordatorios

- `di a crédito 250 venta` prepara una cuenta por cobrar.
- `me dieron a crédito 400 compra` prepara una cuenta por pagar.
- Completa el cliente/proveedor, concepto y monto, y elige un intervalo en minutos, horas, días o semanas; para meses o una fecha concreta, usa el calendario.
- Los créditos quedan separados del saldo de caja hasta liquidarlos. Al marcarlos como cobrados o pagados, Orbint crea también el movimiento correspondiente en caja.
- Los recordatorios aparecen mientras Orbint está abierto. Para recibir un aviso con Orbint cerrada, pulsa **Descargar .ics** en el crédito pendiente, abre el archivo descargado y confirma añadir el evento al calendario. En el teléfono, usa la app Archivos/Descargas para abrirlo y selecciona tu app de calendario si te lo pide.
- El evento de calendario no incluye el monto, el nombre del cliente/proveedor ni el concepto. Si liquidas el crédito antes de su fecha, elimina manualmente ese evento del calendario: Orbint no puede cancelar eventos que ya importaste.
- Puedes activar las notificaciones del navegador como alternativa mientras Orbint esté abierta.
- Si escribes o dictas “borra todo” o “borra movimientos”, Orbint no borra de inmediato: abre una confirmación, genera y descarga primero un Excel de respaldo de la caja y luego exige una segunda confirmación. Si el Excel no se puede generar, conserva los movimientos. Este flujo borra solo movimientos de caja; no borra créditos.
- Dot puede consultar los créditos pendientes. Puedes exportarlos con **Descargar créditos CSV**. Esos datos permanecen localmente en el dispositivo.

## Datos y privacidad

Los movimientos y créditos se guardan en el almacenamiento local del navegador y no se envían a servicios de IA ni se sincronizan entre dispositivos. El dictado de voz puede procesarse mediante el servicio del navegador. Si ya creaste un Worker y una clave de OpenAI, Orbint dejó de utilizarlos; para cerrarlos por completo, elimina el Worker desde Cloudflare y revoca la clave en la plataforma de OpenAI. La app puede descargar una copia del libro de Excel con movimientos en la hoja `MOVIMIENTOS CAJA`; el archivo descargado no se mantiene sincronizado.

Este repositorio es público y contiene únicamente los archivos de la aplicación y su plantilla vacía de Excel. No contiene registros de caja.

Consulta la [bitácora de creación y cambios de Orbint](./BITACORA.md).
