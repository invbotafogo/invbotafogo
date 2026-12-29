import { ArrowRight } from './icons';
import { REDES } from '../../lib/constants';
import { formatarPublicacao } from '../../lib/youtube';
import { useCortes } from '../../hooks/useCortes';
import { QUANTIDADE_CORTES } from '../../lib/instagram';

/**
 * Seção "Últimos cortes": os Reels da igreja adicionados pelo formulário do
 * GitHub (workflow cortes.yml), do post mais novo para o mais antigo. Cada card
 * abre o Reel no Instagram.
 *
 * Sem cortes (JSON ainda não gerado ou fora do ar), a seção some inteira em
 * vez de mostrar um bloco vazio.
 */
export function EdCortes() {
  const { cortes, carregando } = useCortes();
  if (!carregando && cortes.length === 0) return null;

  return (
    <section className="ed reveal ed-top ed-cortes" aria-labelledby="cortes-titulo">
      <div className="lead-col">
        <p className="kicker">No Instagram</p>
        <h3 id="cortes-titulo">Últimos cortes</h3>
        <p className="cortes-intro">Trechos das mensagens para assistir e compartilhar.</p>
        <a className="btn btn-ghost" href={REDES.instagram} target="_blank" rel="noreferrer">
          Ver mais no Instagram <ArrowRight />
        </a>
      </div>

      <ul className="cortes-lista" aria-busy={carregando}>
        {carregando
          ? Array.from({ length: QUANTIDADE_CORTES }, (_, i) => (
              <li key={i} className="corte corte-carregando" aria-hidden="true" />
            ))
          : cortes.map((corte) => (
              <li key={corte.id} className="corte">
                <a href={corte.link} target="_blank" rel="noreferrer">
                  <span className={corte.capa ? 'corte-capa' : 'corte-capa corte-sem-capa'}>
                    {corte.capa ? (
                      <img src={corte.capa} alt="" loading="lazy" />
                    ) : (
                      <i className="fa-brands fa-instagram corte-sem-capa-icone" aria-hidden="true" />
                    )}
                    <i className="fa-solid fa-play corte-play" aria-hidden="true" />
                    <i className="fa-brands fa-instagram corte-selo" aria-hidden="true" />
                  </span>
                  <span className="corte-titulo">{corte.titulo || 'Assistir no Instagram'}</span>
                  {corte.publicadoEm && (
                    <span className="corte-data">{formatarPublicacao(corte.publicadoEm)}</span>
                  )}
                </a>
              </li>
            ))}
      </ul>
    </section>
  );
}
