async function bootstrap() {
  if (import.meta.env.ERUDA_LOAD === 'true') {
    const { default: eruda } = await import('eruda');
    eruda.init();
  }

  await import('./main-app.js');
}

void bootstrap();
