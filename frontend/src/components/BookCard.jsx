import Icon from './Icons';
import BookLikes from './BookLikes';
import {languages,bookTelegramChat,bookTerms,bookAddedDate} from '../lib/books';
export default function BookCard({book,number,manageable,busy,districtTitle,onEdit,onDelete,onShelf,likesStore,mine=false}) {
 const url=bookTelegramChat(book);
 const district=districtTitle||book.district||'—';
 const title=[book.title,book.author?.trim()].filter(Boolean).join(', ');
 return <li className="book-card" aria-labelledby={'book-'+book.id}>
  <div className="card-top"><span className="catalog-number">№ {String(number).padStart(3,'0')}</span>
   {book.available===false&&!mine&&<span className="shelf-removed-chip">Убрано с полки</span>}
   {mine&&manageable&&<div className="card-actions"><button className="card-icon-button edit-button" title={book.available===false?'Вернуть на полку':'Убрать с полки'} aria-label={`${book.available===false?'вернуть книгу на полку':'убрать книгу с полки'} «${book.title}»`} disabled={busy} onClick={()=>onShelf(book)}><Icon name={book.available===false?'shelfReturn':'shelfRemove'}/></button><button className="card-icon-button edit-button" title="Редактировать книгу" aria-label={`редактировать книгу «${book.title}»`} disabled={busy} onClick={()=>onEdit(book)}><Icon name="edit"/></button><button className="card-icon-button delete-button" title="Удалить книгу" aria-label={`удалить книгу «${book.title}»`} disabled={busy} onClick={()=>onDelete(book)}><Icon name="trash"/></button></div>}
  </div>
  <h3 className="book-title" title={title} id={'book-'+book.id}>{title}</h3>
  <dl className="card-details">
   <div className="book-detail-item"><dt className="book-detail-icon" title="Язык"><span className="sr-only">Язык</span><Icon name="language"/></dt><dd title={languages[book.language]}>{languages[book.language]||'язык не указан'}</dd></div>
   <div className="book-detail-item card-date"><dt className="book-detail-icon" title="Дата добавления"><span className="sr-only">Дата добавления</span><Icon name="date"/></dt><dd><time className="book-added-date" dateTime={book.created_at||undefined}>{bookAddedDate(book.created_at)}</time></dd></div>
   <div className={`book-detail-item ${book.offer_type==='отдам'?'terms-give':book.offer_type==='продам'?'terms-sell':''}`}><dt className="book-detail-icon" title="Условия"><span className="sr-only">Условия</span><Icon name={book.offer_type==='продам'?'sell':book.offer_type==='отдам'?'give':'terms'}/></dt><dd title={bookTerms(book)}>{bookTerms(book)}</dd></div>
   <div className="book-detail-item card-district"><dt className="book-detail-icon" title="Район"><span className="sr-only">Район</span><Icon name="location"/></dt><dd title={district} className={book.district_id==='new-year-event'?'pickup-location':undefined}>{district}</dd></div>
  </dl>
  <div className="card-footer">{mine?<div className="card-owner"><span className={`shelf-state-chip ${book.available===false?'removed':'on-shelf'}`}>{book.available===false?'Убрана с полки':'На полке'}</span></div>:<div className="card-owner"><span className="owner-label">написать владельцу:</span>{url?<a className="write-button" href={url} rel="noreferrer">{book.owner_name||'—'}</a>:<span>{book.owner_name||'—'}</span>}</div>}{likesStore&&<BookLikes book={book} store={likesStore}/>}</div>
 </li>;
}
