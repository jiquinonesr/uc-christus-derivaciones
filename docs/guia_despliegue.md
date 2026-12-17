# Guía de despliegue

Son archivos estáticos: no hay servidor, variables de entorno ni credenciales. Todavía no hay una URL publicada.

**Antes de publicar**, confirma que los originales no estén en la carpeta:

```bash
node scripts/audit_privacy.js <carpeta con los originales>   # debe decir APROBADO
```

## Opción A. Netlify, arrastrando una carpeta

1. Entra a <https://app.netlify.com/drop> con tu cuenta.
2. Arrastra la carpeta `dist/`.
3. Copia la URL que entrega.

## Opción B. GitHub Pages, sin usar la terminal

1. En <https://github.com/new> crea el repositorio `uc-christus-derivaciones`. Con el plan gratuito, Pages requiere que sea público.
2. Elige «uploading an existing file» y arrastra el **contenido** de la carpeta del proyecto, no la carpeta misma. `index.html` debe quedar en la raíz.
3. Ve a **Settings → Pages**. En «Build and deployment» elige «Deploy from a branch», rama `main`, carpeta `/ (root)`, y guarda.
4. En uno o dos minutos la dirección aparece en esa misma página, con la forma `https://TU-USUARIO.github.io/uc-christus-derivaciones/`.

Con Git instalado:

```bash
git init -b main
git add .
git commit -m "Derivaciones Inteligentes: prototipo para el desafío UC CHRISTUS"
git remote add origin https://github.com/TU-USUARIO/uc-christus-derivaciones.git
git push -u origin main
```

`.gitignore` excluye `privado/`, `derivaciones.csv` y el ZIP original.

## Opción C. Vercel

```bash
npx vercel dist --prod
```

Pide iniciar sesión la primera vez.

## Verificar lo publicado

1. Abre la URL en una ventana de incógnito y en un teléfono.
2. En «Nueva derivación», usa el ejemplo «Alarma con datos personales». Debe decir **Cardiología · Urgente**, con tres datos ocultos.
3. En «Reportes», descarga `salida.csv` y confirma que tenga 120 filas.
4. En «Privacidad y seguridad», activa y desactiva la simulación de falla.

## Compartir sin publicar

Envía `UC_CHRISTUS_Derivaciones_Inteligentes.html` por correo, WhatsApp o Drive. Quien lo reciba debe **descargarlo y abrirlo en el navegador**: la vista previa de Drive o del correo muestra el código o bloquea los scripts.

## Al actualizar

```bash
npm run todo     # regenera salidas, HTML y dist/, y corre las pruebas
```
