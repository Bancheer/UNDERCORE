import { useState } from 'react';
import { Button } from '../../components/Button.jsx';
import { Panel } from '../../components/Panel.jsx';
import { Textarea } from '../../components/Textarea.jsx';
import { useAction } from '../../hooks/useAction.js';
import { useRequest } from '../../hooks/useRequest.js';
import { addNote, listNotes } from '../../services/campaignService.js';
import { formatDateTime } from '../../utils/format.js';
import styles from './NotesPanel.module.css';

const MAX_LENGTH = 1000;

export function NotesPanel({ label, campaignId }) {
  const { data: notes, error } = useRequest(listNotes, { campaignId });
  const [body, setBody] = useState('');
  const runAction = useAction();

  function handleSubmit(event) {
    event.preventDefault();
    return runAction(async () => {
      await addNote(campaignId, body);
      setBody(''); // only after success, otherwise an error would lose the text
    }, 'Note added');
  }

  return (
    <Panel label={label} title="Notes">
      <form className={styles.form} onSubmit={handleSubmit}>
        <Textarea
          label="New note"
          maxLength={MAX_LENGTH}
          value={body}
          onChange={(event) => setBody(event.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={body.trim() === ''}>
          Add note
        </Button>
      </form>
      <ul>
        {notes?.map((note) => (
          <li key={note.id} className={styles.note}>
            <p className="tech-label">
              {note.author.name} / {formatDateTime(note.createdAt)}
            </p>
            <p>{note.body}</p>
          </li>
        ))}
      </ul>
      {error && <p className={styles.empty}>Notes were not loaded.</p>}
      {notes?.length === 0 && <p className={styles.empty}>No notes yet.</p>}
    </Panel>
  );
}
