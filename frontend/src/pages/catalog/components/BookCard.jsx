import Icon from '../../../components/ui/Icons';
import BookLikes from './BookLikes';
import BookActions from './BookActions';
import {languages,bookTelegramChat,bookTerms,bookAddedDate} from '../../../lib/books';
export default function BookCard({book,manageable,busy,districtTitle,onEdit,onDelete,onShelf,likesStore,mine=false,isAdmin=false,canInteract=true}) {
 const url=bookTelegramChat(book);
 const district=districtTitle||book.district||'—';
 const title=[book.title,book.author?.trim()].filter(Boolean).join(', ');
 return <li className="book-card" aria-labelledby={'book-'+book.id}>
  <div className="card-top"><h3 className="book-title" title={title} id={'book-'+book.id}>{title}</h3>

  </div>
  <dl className="card-details">
   <div className="book-detail-item"><dt className="book-detail-icon" title="Язык"><span className="sr-only">Язык</span><Icon name="language"/></dt><dd title={languages[book.language]}>{languages[book.language]||'язык не указан'}</dd></div>
   <div className="book-detail-item card-district"><dt className="book-detail-icon" title="Район"><span className="sr-only">Район</span><Icon name="location"/></dt><dd title={district} className={book.district_id==='new-year-event'?'pickup-location':undefined}>{district}{book.district_id==='new-year-event'&&<span className="pickup-hat" aria-hidden="true"><svg viewBox="0 0 32 26"><path d="M5 20Q7 2 21 3L29 12L24 14L19 9L19 20Z" fill="#be2c39"/><path d="M4 19H22V24H4Z" fill="#fff9ed"/><circle cx="28" cy="13" r="4" fill="#fff9ed"/></svg></span>}</dd></div>
   <div className={`book-detail-item ${book.offer_type==='отдам'?'terms-give':book.offer_type==='продам'?'terms-sell':''}`}><dt className="book-detail-icon" title="Условия"><span className="sr-only">Условия</span><Icon name={book.offer_type==='продам'?'sell':book.offer_type==='отдам'?'give':'terms'}/></dt><dd title={bookTerms(book)}>{bookTerms(book)}</dd></div>
   <div className="book-detail-item card-date"><dt className="book-detail-icon" title="Дата добавления"><span className="sr-only">Дата добавления</span><Icon name="date"/></dt><dd><time className="book-added-date" dateTime={book.created_at||undefined}>{bookAddedDate(book.created_at)}</time></dd></div>
  </dl>
  {(mine||canInteract||isAdmin)&&<div className="card-footer">{mine&&!isAdmin?<div className="card-owner"><span className={`shelf-state-chip ${book.publication_status==='pre_published'?'awaiting-publication':book.available===false?'removed':'on-shelf'}`}>{book.publication_status==='pre_published'?'Ожидает публикации':book.available===false?'Убрана с полки':'На полке'}</span></div>:<div className="card-owner card-owner-contact"><span className="owner-label">написать владельцу:</span>{url?<a className="write-button" href={url} rel="noreferrer">{book.owner_name||'—'}</a>:<span>{book.owner_name||'—'}</span>}</div>}<div className="card-footer-actions">{canInteract&&likesStore&&<BookLikes book={book} store={likesStore}/>} {(mine||isAdmin)&&manageable&&<BookActions {...{book,busy,onShelf,onEdit,onDelete}}/>}</div></div>}
  {isAdmin&&<div className="card-admin-statuses" aria-label="Статус книги"><span className={`shelf-state-chip ${book.publication_status==='pre_published'?'awaiting-publication':book.available===false?'removed':'on-shelf'}`}>{book.publication_status==='pre_published'?'Ожидает публикации':book.available===false?'Убрана с полки':'На полке'}</span>{book.publication_status==='pre_published'&&book.available===false&&<span className="shelf-state-chip removed">Убрана с полки</span>}</div>}
 </li>;
}
