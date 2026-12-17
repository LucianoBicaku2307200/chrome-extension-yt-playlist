import { useId, useState, type FormEvent } from 'react'

type Props = { tags: string[]; suggestions: string[]; onChange: (tags: string[]) => void }

export default function TagEditor({ tags, suggestions, onChange }: Props) {
  const [draft, setDraft] = useState('')
  const listId = useId()

  const add = (event: FormEvent) => {
    event.preventDefault()
    if (draft.trim()) onChange([...tags, draft])
    setDraft('')
  }

  return (
    <div className="tag-editor">
      {tags.map((tag, index) => (
        <span key={tag} className="chip">
          <button
            disabled={index === 0}
            title={index === 0 ? 'Primary tag: sets the volume' : 'Make primary'}
            onClick={() => onChange([tag, ...tags.filter((other) => other !== tag)])}
          >
            {index === 0 && '★ '}
            {tag}
          </button>
          <button
            className="icon"
            aria-label={`Remove tag ${tag}`}
            onClick={() => onChange(tags.filter((other) => other !== tag))}
          >
            ×
          </button>
        </span>
      ))}
      <form onSubmit={add}>
        <input
          autoFocus
          aria-label="Add tag"
          placeholder="Add tag, press Enter"
          list={listId}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
        />
        <datalist id={listId}>
          {suggestions
            .filter((tag) => !tags.includes(tag))
            .map((tag) => (
              <option key={tag} value={tag} />
            ))}
        </datalist>
      </form>
    </div>
  )
}
