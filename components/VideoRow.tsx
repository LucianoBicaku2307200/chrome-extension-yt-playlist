import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState } from 'react'
import { send } from '@/lib/messages'
import type { Video } from '@/lib/types'
import { thumbnailUrl, watchUrl } from '@/lib/youtube'
import TagEditor from './TagEditor'

type Props = {
  video: Video
  playing: boolean
  sortable: boolean
  suggestions: string[]
  run: (action: Promise<unknown>) => void
}

export default function VideoRow({ video, playing, sortable, suggestions, run }: Props) {
  const [editing, setEditing] = useState(false)
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } =
    useSortable({ id: video.id, disabled: !sortable })

  const progress = video.watched ? 1 : video.duration ? video.position / video.duration : 0
  const className = ['row', video.watched && 'watched', playing && 'playing', isDragging && 'dragging']
    .filter(Boolean)
    .join(' ')

  return (
    <li
      ref={setNodeRef}
      className={className}
      style={{ transform: CSS.Translate.toString(transform), transition }}
    >
      {sortable && (
        <button
          ref={setActivatorNodeRef}
          className="icon handle"
          {...attributes}
          {...listeners}
          aria-label={`Move ${video.title}`}
        >
          ⠿
        </button>
      )}
      <a
        className="play"
        href={watchUrl(video.id)}
        title={`${video.title}\nCtrl+click to open in a separate tab`}
        onClick={(event) => {
          event.preventDefault()
          run(send('play', { id: video.id, newTab: event.ctrlKey || event.metaKey }))
        }}
      >
        <span className="thumb">
          <img src={thumbnailUrl(video.id)} alt="" loading="lazy" draggable={false} />
          {progress > 0 && <span className="progress" style={{ width: `${progress * 100}%` }} />}
        </span>
        <span className="text">
          <span className="title">{video.title}</span>
          <span className="meta">
            {[playing && 'Playing', video.watched && 'Watched', video.channel].filter(Boolean).join(' · ')}
          </span>
          {!editing && video.tags.length > 0 && <span className="meta tags">{video.tags.join(', ')}</span>}
        </span>
      </a>
      <span className="actions">
        <button
          className="icon"
          aria-expanded={editing}
          aria-label={`Edit tags of ${video.title}`}
          title="Edit tags"
          onClick={() => setEditing(!editing)}
        >
          #
        </button>
        <button
          className="icon"
          aria-label={`Remove ${video.title}`}
          title="Remove from list"
          onClick={() => run(send('remove', { id: video.id }))}
        >
          ×
        </button>
      </span>
      {editing && (
        <TagEditor
          tags={video.tags}
          suggestions={suggestions}
          onChange={(tags) => run(send('setTags', { id: video.id, tags }))}
        />
      )}
    </li>
  )
}
