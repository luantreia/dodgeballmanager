import { destinosDe } from './navegacion';

const ver = (...permisos: string[]) => {
  const d = destinosDe((p) => permisos.includes('team.*') || permisos.includes(p));
  return [d.principales.map((x) => x.label), d.secundarias.map((x) => x.label)];
};

it('cada rol ve sólo sus secciones', () => {
  expect(ver('team.*')).toEqual([['Inicio', 'Partidos', 'Equipo', 'Stats'], ['Competencias', 'Entrenamientos', 'Perfil']]);
  expect(ver('stats.capture', 'stats.view_private')).toEqual([['Inicio', 'Partidos', 'Equipo', 'Stats'], ['Competencias', 'Perfil']]);
  expect(ver('stats.view_private', 'trainings.manage')).toEqual([['Inicio', 'Partidos', 'Equipo', 'Entrenamientos'], ['Competencias', 'Stats', 'Perfil']]);
  expect(ver()).toEqual([['Inicio', 'Partidos', 'Equipo'], ['Competencias', 'Perfil']]);
});
