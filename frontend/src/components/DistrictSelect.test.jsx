import {afterEach,expect,it,vi} from 'vitest';
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import DistrictSelect from './DistrictSelect';
afterEach(cleanup);
it('sorts districts alphabetically between the event and the emphasized other option',()=>{
 const items=[{id:'z',title:'Zeta'},{id:'new-year-event',title:'принесу на Новый год'},{id:'a',title:'Água'},{id:'b',title:'Bairro'}];
 render(<DistrictSelect items={items} includeEvents onChange={vi.fn()}/>);
 fireEvent.click(screen.getByRole('combobox',{name:'Район'}));
 const options=screen.getAllByRole('option');
 expect(options.map(node=>node.textContent)).toEqual(['✦ принесу на Новый год','Água','Bairro','Zeta','Другой район']);
 expect(options.at(-1).className).toContain('other-district-option');
});

it('uses only the canonical title for an ID and excludes event pickup from a home district',()=>{
 render(<DistrictSelect items={[{id:'rio-tavares',title:'Rio Tavares'},{id:'new-year-event',title:'принесу на Новый год'}]} value="rio-tavares" onChange={vi.fn()}/>);
 expect(screen.getByRole('combobox',{name:'Район'}).textContent).toBe('Rio Tavares');
 fireEvent.click(screen.getByRole('combobox',{name:'Район'}));
 expect(screen.queryByRole('option',{name:/Новый год/})).toBeNull();
});
