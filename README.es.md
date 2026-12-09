# blind-cv

[![CI](https://github.com/benzepeda/blind-cv/actions/workflows/ci.yml/badge.svg)](https://github.com/benzepeda/blind-cv/actions/workflows/ci.yml)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)

**Anonimiza CVs para selección a ciegas.** blind-cv quita los datos personales que pueden sesgar una contratación (nombre, foto, edad, sexo, estado civil, nacionalidad, religión, contacto, documentos de identidad) y deja intacto lo que importa para evaluar: experiencia, formación, habilidades, idiomas y logros.

_[Read in English](README.md) · [Probalo en el navegador](https://benzepeda.github.io/blind-cv/)_

## Por qué

Los estudios sobre contratación encuentran una y otra vez que CVs idénticos reciben respuestas distintas según el nombre, la edad o el origen que sugieren. Ocultar esos datos en la primera lectura ayuda a que la decisión se base en el trabajo de la persona.

## Instalación y uso

```sh
npm install github:benzepeda/blind-cv
```

Se instala directo desde este repositorio de GitHub (no está publicado en npm); npm lo compila durante la instalación.

```js
import { anonymize, detect } from 'blind-cv';

const { text, findings } = anonymize(textoDelCv);
// text: el CV con los datos reemplazados por [NOMBRE], [CORREO], [TELÉFONO]...
// findings: tipo, valor original, posición (inicio, fin) y reemplazo de cada dato

const encontrados = detect(textoDelCv); // solo detecta, no cambia nada
```

Opciones principales: `languages` (`en`, `es`, `pt`, `fr`), `countries` (documentos a buscar), `types` (qué quitar), `mode` (`redact` → `[NOMBRE]`, `mask` → `████`, `remove`), `labelLanguage`, `keep` (términos que nunca se tocan) y `names` (nombres que ya conocés). También hay `anonymizeHtml` (quita la foto y los enlaces a redes) y `anonymizeJsonResume` (formato JSON Resume).

Línea de comandos (funciona con `npx` después de instalarlo desde GitHub como arriba; con `npm install -g github:benzepeda/blind-cv` queda disponible en cualquier carpeta):

```sh
npx blind-cv cv.txt > cv-ciego.txt
npx blind-cv cv.txt --json        # los hallazgos en JSON
```

Detecta documentos de 21 países (DUI, DPI, DNI, CURP, RFC, RUT, CI, Cédula, CPF, SSN, SIN, NIN, NIF/NIE, NIR y pasaporte con etiqueta), con validación del dígito verificador cuando el documento lo tiene. La tabla completa y todas las opciones están en el [README en inglés](README.md).

## Limitaciones

- **No es perfecto.** Funciona con patrones, no con un modelo de lenguaje: se le puede escapar algún dato y a veces tapa algo inofensivo. **Revisá siempre el resultado**; la lista de hallazgos está para eso.
- **No reemplaza una revisión humana** ni un proceso de selección justo.
- Lee texto: para PDF o Word, extraé el texto primero.
- **No es asesoría legal** sobre protección de datos.

## Contribuir

Se agradecen especialmente países e idiomas nuevos: cada país es un archivo en `src/countries/` y cada idioma un archivo en `src/i18n/`. Ver [CONTRIBUTING.md](CONTRIBUTING.md). Usá solo datos inventados.

## Licencia

[MIT](LICENSE) © Ben Zepeda
