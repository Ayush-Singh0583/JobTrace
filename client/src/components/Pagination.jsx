import { pageNumbers } from '../utils/pagination'

// The page buttons under a long list: Previous, 1 2 3 4 ..., Next.
//   page        the page being shown (1 is the first)
//   totalPages  how many pages there are
//   onChange    called with the page number the user picked
// Nothing is drawn when there is only one page.
function Pagination({ page, totalPages, onChange }) {
  if (totalPages <= 1) return null

  return (
    <nav className="pagination" aria-label="Pages">
      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
      >
        Previous
      </button>

      {pageNumbers(page, totalPages).map((item) =>
        typeof item === 'string' ? (
          <span key={item} className="pagination-gap" aria-hidden="true">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            className={item === page ? 'btn btn-primary page-button' : 'btn btn-secondary page-button'}
            onClick={() => onChange(item)}
            aria-label={`Page ${item}`}
            aria-current={item === page ? 'page' : undefined}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        className="btn btn-secondary"
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
      >
        Next
      </button>
    </nav>
  )
}

export default Pagination
