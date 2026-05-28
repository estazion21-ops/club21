"use client";

import { useEffect } from "react";
import { AppErrorState } from "@/components/layout/app-error-state";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <AppErrorState
      title="La aplicacion encontro un error inesperado"
      detail="La informacion local sigue protegida. Puedes reintentar la carga sin perder registros."
      onRetry={reset}
    />
  );
}
