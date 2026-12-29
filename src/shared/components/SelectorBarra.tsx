import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { Listbox, Transition } from '@headlessui/react';
import { CheckIcon, ChevronUpDownIcon } from '@heroicons/react/24/outline';

/**
 * Selector de la barra de navegación (equipo, jugador, organización), igual en todas las apps.
 * Mismo archivo en cada app: si se cambia acá, cambiarlo en las demás.
 */
export type OpcionBarra = { valor: string; texto: string; /** Línea que la separa de las anteriores. */ separada?: boolean };

type Props = {
  /** Qué se elige, para lectores de pantalla. */
  etiqueta: string;
  valor: string;
  /** Lo que se lee con el menú cerrado. */
  texto: string;
  opciones: OpcionBarra[];
  onCambiar: (valor: string) => void;
  /** Marca al lado del nombre, por ejemplo «Sin verificar». */
  marca?: ReactNode;
};

// En celular ocupa lo que sobra; en escritorio mide siempre lo mismo.
const ANCHO = 'min-w-0 flex-1 lg:max-w-[14rem]';

export const SelectorBarraCargando = ({ etiqueta }: { etiqueta: string }) => (
  <div role="status" aria-label={etiqueta} className={`${ANCHO} h-11 animate-pulse rounded-lg bg-slate-200`} />
);

export default function SelectorBarra({ etiqueta, valor, texto, opciones, onCambiar, marca }: Props) {
  return (
    <Listbox value={valor} onChange={onCambiar}>
      <div className={`relative ${ANCHO}`}>
        <Listbox.Button className="relative flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white py-2 pl-3 pr-9 text-left text-sm font-medium text-slate-700 shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/20">
          {/* Headless UI pisa aria-labelledby: la etiqueta tiene que ir adentro del botón. */}
          <span className="block min-w-0 truncate"><span className="sr-only">{etiqueta}: </span>{texto}</span>
          {marca}
          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2 text-muted">
            <ChevronUpDownIcon aria-hidden="true" className="h-5 w-5" />
          </span>
        </Listbox.Button>
        <Transition as={Fragment} leave="transition ease-in duration-100" leaveFrom="opacity-100" leaveTo="opacity-0">
          <Listbox.Options className="absolute right-0 z-10 mt-1 max-h-60 w-max min-w-full max-w-[16rem] overflow-auto rounded-lg bg-white py-1 text-sm shadow-lg ring-1 ring-black/5 focus:outline-none">
            {opciones.map((o) => (
              <Listbox.Option
                key={o.valor}
                value={o.valor}
                className={({ active }: { active: boolean }) =>
                  `relative flex min-h-11 cursor-pointer select-none items-center py-2 pl-10 pr-4 lg:min-h-0 ${o.separada ? 'mt-1 border-t border-slate-200' : ''} ${active ? 'bg-brand-50 text-brand-700' : 'text-slate-700'}`
                }
              >
                {({ selected }: { selected: boolean }) => (
                  <>
                    <span className={`block truncate ${selected ? 'font-semibold' : 'font-normal'}`}>{o.texto}</span>
                    {selected ? (
                      <span className="absolute inset-y-0 left-0 flex items-center pl-3 text-brand-600">
                        <CheckIcon aria-hidden="true" className="h-5 w-5" />
                      </span>
                    ) : null}
                  </>
                )}
              </Listbox.Option>
            ))}
          </Listbox.Options>
        </Transition>
      </div>
    </Listbox>
  );
}
