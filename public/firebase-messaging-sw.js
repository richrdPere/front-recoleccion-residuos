self.addEventListener(
  'notificationclick',
  event => {
    event.stopImmediatePropagation();
    event.notification.close();

    const destino = new URL(
      '/rutas',
      self.location.origin,
    ).href;

    event.waitUntil(
      (async () => {
        const ventanas =
          await self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true,
          });

        for (const ventana of ventanas) {
          const url = new URL(ventana.url);

          if (
            url.origin === self.location.origin &&
            url.pathname === '/rutas'
          ) {
            return ventana.focus();
          }
        }

        return self.clients.openWindow(destino);
      })(),
    );
  },
);

importScripts(
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-app-compat.js',
);

importScripts(
  'https://www.gstatic.com/firebasejs/12.19.0/firebase-messaging-compat.js',
);

firebase.initializeApp({
  apiKey:
    'AIzaSyAR1e5Rjk0GJJcCpZ2W60H4v86J0j-ivcU',

  authDomain:
    'recoleccion-calca-municipal.firebaseapp.com',

  projectId:
    'recoleccion-calca-municipal',

  storageBucket:
    'recoleccion-calca-municipal.firebasestorage.app',

  messagingSenderId:
    '1072750438984',

  appId:
    '1:1072750438984:web:7c197857f140bc8ca2467d',
});

firebase.messaging().onBackgroundMessage(
  payload => {
    // Firebase muestra automáticamente los mensajes
    // que contienen "notification". No duplicarlos.
    if (
      payload.notification ||
      payload.data?.canal !== 'PUBLICO_WEB'
    ) {
      return;
    }

    return self.registration.showNotification(
      payload.data.titulo ||
      'Aviso de recolección',
      {
        body:
          payload.data.mensaje ||
          'Consulta el estado de tu ruta.',

        tag:
          'aviso-web-' +
          (payload.data.id_aviso || ''),

        data: {
          url: '/rutas',
        },
      },
    );
  },
);
