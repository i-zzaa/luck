import { useEffect, useState } from 'react';

// Mesmo corte do `lg:` do Tailwind: daqui pra cima entra o menu lateral,
// abaixo continua a tab bar do rodapé.
const CONSULTA = '(min-width: 1024px)';

const combina = () =>
  typeof window !== 'undefined' && Boolean(window.matchMedia?.(CONSULTA).matches);

export function useIsDesktop(): boolean {
  const [desktop, setDesktop] = useState(combina);

  useEffect(() => {
    const media = window.matchMedia?.(CONSULTA);
    if (!media) return;
    const atualizar = () => setDesktop(media.matches);
    atualizar();
    media.addEventListener('change', atualizar);
    return () => media.removeEventListener('change', atualizar);
  }, []);

  return desktop;
}
