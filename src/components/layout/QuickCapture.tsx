import { useEffect, useState } from 'react';
import { CheckSquare, NotebookPen, BellRing } from 'lucide-react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea, Field } from '@/components/ui/input';
import { Segmented } from '@/components/ui/misc';
import { useTasks } from '@/stores/tasks';
import { useNotes } from '@/stores/notes';
import { todayYmd } from '@/lib/date';
import { format, addHours } from 'date-fns';

type Kind = 'task' | 'note' | 'reminder';

export function QuickCapture() {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>('task');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [date, setDate] = useState(todayYmd());
  const [time, setTime] = useState('');
  const addTask = useTasks(s => s.addTask);
  const addNote = useNotes(s => s.addNote);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const k = (e as CustomEvent<Kind | undefined>).detail;
      setKind(k ?? 'task'); setTitle(''); setBody(''); setDate(todayYmd()); setTime(k === 'reminder' ? format(addHours(new Date(), 1), 'HH:00') : ''); setOpen(true);
    };
    addEventListener('ds:capture', onOpen);
    return () => removeEventListener('ds:capture', onOpen);
  }, []);

  const save = () => {
    if (!title.trim()) return;
    if (kind === 'note') {
      addNote({ title: title.trim(), content: body ? `<p>${body.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '</p><p>')}</p>` : '', preview: body.slice(0, 140) });
      toast.success('Note saved');
    } else {
      addTask({ title: title.trim(), description: body, dueDate: date || null, dueTime: time || null, reminderMinutes: kind === 'reminder' ? 0 : time ? 10 : null });
      toast.success(kind === 'reminder' ? `Reminder set for ${time || 'today'}` : 'Task added to Inbox');
    }
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent title="Quick capture" description="Jot it down now, sort it out later.">
        <form onSubmit={e => { e.preventDefault(); save(); }} className="flex flex-col gap-4">
          <Segmented<Kind> value={kind} onChange={setKind} className="self-start" options={[
            { value: 'task', label: <span className="flex items-center gap-1.5"><CheckSquare className="size-3.5" />Task</span> },
            { value: 'note', label: <span className="flex items-center gap-1.5"><NotebookPen className="size-3.5" />Note</span> },
            { value: 'reminder', label: <span className="flex items-center gap-1.5"><BellRing className="size-3.5" />Reminder</span> },
          ]} />
          <Input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder={kind === 'note' ? 'Note title' : kind === 'reminder' ? 'Remind me to…' : 'What needs doing?'} aria-label="Title" />
          {kind !== 'reminder' && <Textarea value={body} onChange={e => setBody(e.target.value)} placeholder={kind === 'note' ? 'Write something…' : 'Details (optional)'} rows={3} aria-label="Details" />}
          {kind !== 'note' && (
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date"><Input type="date" value={date} onChange={e => setDate(e.target.value)} required={kind === 'reminder'} /></Field>
              <Field label="Time"><Input type="time" value={time} onChange={e => setTime(e.target.value)} required={kind === 'reminder'} /></Field>
            </div>
          )}
          <DialogFooter className="mt-1">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={!title.trim()}>Save</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
