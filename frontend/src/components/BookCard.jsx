import Icon from './Icons';
import {languages,normalizeTelegram,bookTerms} from '../lib/books';
export default function BookCard({book,number,manageable,busy,districtTitle,onEdit,onDelete,onToggle}) {
 const url=normalizeTelegram(book.telegram_url),status=book.available?'доступно':'недоступно';
 return <li className={'book-card'+(!book.available?' unavailable':'')} aria-labelledby={'book-'+book.id}>
  <div className="card-top"><span className="catalog-number">№ {String(number).padStart(3,'0')}</span>
   {manageable?<button className="status-button" aria-pressed={book.available} aria-label={`доступность книги «${book.title}»: ${status}`} disabled={busy} onClick={()=>onToggle(book)}>{status}</button>:<span className="status-button read-only" data-available={book.available}>{status}</span>}
  </div>
  <h3 className="book-title" id={'book-'+book.id}>{book.title}</h3><p className="book-language">{languages[book.language]||'язык не указан'}</p>
  <dl className="card-details"><div><dt>условия</dt><dd>{bookTerms(book)}</dd></div><div><dt>район</dt><dd className={book.district_id==='new-year-event'?'pickup-location':undefined}>{districtTitle||book.district||'—'}</dd></div></dl>
  <div className="card-footer"><div className="card-owner"><span className="owner-label">написать владельцу:</span>{url?<a className="write-button" href={url} target="_blank" rel="noopener noreferrer">{book.owner_name||'—'}</a>:<span>{book.owner_name||'—'}</span>}</div>
  {manageable&&<div className="card-actions"><button className="edit-button" aria-label={`редактировать книгу «${book.title}»`} disabled={busy} onClick={()=>onEdit(book)}><Icon name="edit"/></button><button className="delete-button" aria-label={`удалить книгу «${book.title}»`} disabled={busy} onClick={()=>onDelete(book)}><Icon name="trash"/></button></div>}</div>
 </li>;
}
