import BookCard from './BookCard';
import {districtTitle as displayDistrict} from '../../../lib/districts';
import {sortBooks,canManageBook} from '../../../lib/books';
export default function BookGrid({books,user,isAdmin,pending,districts=[],onEdit,onDelete,onShelf,likesStore,mine=false,canInteract=true}){
 return <ol className="book-grid" aria-label="каталог книг" aria-live="polite" aria-relevant="additions">{sortBooks(books).map(book=><BookCard key={book.id} {...{book,onEdit,onDelete,onShelf,likesStore,mine,isAdmin,canInteract}} districtTitle={displayDistrict(book.district_id,book.custom_district,book.district)} manageable={canManageBook(book,user,isAdmin)} busy={pending.has(book.id)}/>)}</ol>;
}
