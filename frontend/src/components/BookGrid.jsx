import BookCard from './BookCard';
import {sortBooks,canManageBook} from '../lib/books';
export default function BookGrid({books,user,isAdmin,pending,districts=[],onEdit,onDelete,onToggle}){
 return <ol className="book-grid" aria-label="каталог книг" aria-live="polite" aria-relevant="additions">{sortBooks(books).map((book,index)=><BookCard key={book.id} {...{book,onEdit,onDelete,onToggle}} number={book.catalog_number??books.length-index} districtTitle={districts.find(d=>d.id===book.district_id)?.legacy_name||book.district} manageable={canManageBook(book,user,isAdmin)} busy={pending.has(book.id)}/>)}</ol>;
}
