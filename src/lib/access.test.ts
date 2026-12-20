import {describe,it,expect} from 'vitest';
import {canReadDriver,canManageDrivers} from './access';
describe('acesso a motoristas',()=>{
 it('administrador acessa todas as fichas',()=>{expect(canReadDriver(true,'admin','outro')).toBe(true);expect(canReadDriver(true,'admin',null)).toBe(true);});
 it('motorista acessa sua ficha e não a de outro',()=>{expect(canReadDriver(false,'motorista','motorista')).toBe(true);expect(canReadDriver(false,'motorista','outro')).toBe(false);});
 it('conta não vinculada não acessa ficha',()=>{expect(canReadDriver(false,'pendente',null)).toBe(false);});
 it('só administrador pode criar e excluir motoristas',()=>{expect(canManageDrivers(true)).toBe(true);expect(canManageDrivers(false)).toBe(false);});
});
