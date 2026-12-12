import {expect,it} from 'vitest';
import {restoredAppPath} from './appRoute';
it('restores a direct users URL after the GitHub Pages fallback',()=>{
 expect(restoredAppPath('https://geometry-software.github.io/pereplet-bookshelf/?__route=%2Fusers','/pereplet-bookshelf/')).toBe('/pereplet-bookshelf/users');
});
it('converts old hash links and rejects outside redirects',()=>{
 expect(restoredAppPath('https://geometry-software.github.io/pereplet-bookshelf/#/admin','/pereplet-bookshelf/')).toBe('/pereplet-bookshelf/users');
 expect(restoredAppPath('https://example.com/?__route=%2F%2Fevil.example','/')).toBe('/');
 expect(restoredAppPath('https://example.com/pereplet-bookshelf/?__route=%2F..%2Foutside','/pereplet-bookshelf/')).toBe('/pereplet-bookshelf/');
});
