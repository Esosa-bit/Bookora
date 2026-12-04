import * as catalog from '../database/repositories/catalog.repository';

export const getCatalog = () => catalog.listCatalog();