import { createContext, useContext } from 'react';

/** Vuelve a cargar todos los datos desde el almacenamiento (después de importar un respaldo). */
export const ReloadContext = createContext<() => void>(() => {});
export const useReloadData = () => useContext(ReloadContext);
