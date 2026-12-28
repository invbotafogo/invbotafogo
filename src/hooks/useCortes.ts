import { useEffect, useState } from 'react';
import { fetchCortes, type Corte } from '../lib/instagram';

/** Os últimos cortes do Instagram, publicados pelo workflow na branch `data`. */
export function useCortes(): { cortes: Corte[]; carregando: boolean } {
  const [estado, setEstado] = useState({ cortes: [] as Corte[], carregando: true });

  useEffect(() => {
    const controller = new AbortController();
    fetchCortes(controller.signal)
      .then((cortes) => setEstado({ cortes, carregando: false }))
      .catch((erro: unknown) => {
        if (controller.signal.aborted) return;
        console.error('Erro ao carregar cortes:', erro);
        setEstado({ cortes: [], carregando: false });
      });
    return () => controller.abort();
  }, []);

  return estado;
}
