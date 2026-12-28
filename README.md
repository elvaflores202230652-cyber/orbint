# Orbint

Aplicación web instalable para registrar entradas y salidas de caja con Dot.

## Uso

Abre el sitio de Orbint en un navegador compatible. En Chrome para Android, abre el menú y selecciona **Instalar aplicación** o **Añadir a pantalla de inicio**. En iPhone, abre el sitio en Safari, pulsa **Compartir** y luego **Añadir a pantalla de inicio**.

Pulsa **Hablar** para dictar un movimiento; revisa el texto y confirma con **Registrar**. El navegador puede enviar el audio a su proveedor de reconocimiento de voz.

El chat de Dot consulta y resume movimientos usando reglas locales sencillas. **No es una IA generativa**; las preguntas, los movimientos y los cálculos del chat no se envían a un servicio de IA.

## Créditos y recordatorios

- `di a crédito 250 venta` prepara una cuenta por cobrar.
- `me dieron a crédito 400 compra` prepara una cuenta por pagar.
- Completa el cliente/proveedor, concepto y monto, y elige un intervalo en minutos, horas, días o semanas; para meses o una fecha concreta, usa el calendario.
- Los créditos quedan separados del saldo de caja hasta liquidarlos. Al marcarlos como cobrados o pagados, Orbint crea también el movimiento correspondiente en caja.
- Los recordatorios aparecen mientras Orbint está abierto. Puedes activar notificaciones del navegador; no se garantiza el aviso con la app cerrada.
- Dot puede listar los créditos pendientes. Puedes exportarlos con **Descargar créditos CSV**. Esos datos permanecen localmente en el dispositivo.

## Datos y privacidad

Los movimientos se guardan en el almacenamiento local del navegador y no se envían a este repositorio ni se sincronizan entre dispositivos. El chat de Dot funciona localmente. El dictado de voz puede procesarse mediante el servicio del navegador. La app puede descargar una copia del libro de Excel con movimientos en la hoja `MOVIMIENTOS CAJA`; el archivo descargado no se mantiene sincronizado.

Este repositorio es público y contiene únicamente los archivos de la aplicación y su plantilla vacía de Excel. No contiene registros de caja.
