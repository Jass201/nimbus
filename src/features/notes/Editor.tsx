import { useEffect, useRef, useState } from 'react';
import { useEditor, EditorContent, type Editor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { TaskList, TaskItem } from '@tiptap/extension-list';
import Placeholder from '@tiptap/extension-placeholder';
import Image from '@tiptap/extension-image';
import { Markdown } from '@tiptap/markdown';
import { Bold, Italic, Underline, Strikethrough, Heading1, Heading2, Heading3, List, ListOrdered, ListChecks, Link2, Code, SquareCode, Quote, Minus, Undo2, Redo2, ImagePlus, Paperclip } from 'lucide-react';
import { Tooltip } from '@/components/ui/misc';
import { cn } from '@/lib/utils';

export interface EditorHandle { editor: Editor | null; }

export function NoteEditor({ content, onChange, onAttach, editorRef }: { content: string; onChange: (html: string, text: string) => void; onAttach: (files: File[]) => void; editorRef?: React.MutableRefObject<Editor | null> }) {
  const editor = useEditor({
    extensions: [
      StarterKit.configure({ link: { openOnClick: false, autolink: true, HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' } }, heading: { levels: [1, 2, 3] } }),
      TaskList, TaskItem.configure({ nested: true }),
      Placeholder.configure({ placeholder: 'Start writing… Use # for headings, - for lists, [] for checklists, ``` for code.' }),
      Image.configure({ allowBase64: true }),
      Markdown,
    ],
    content,
    editorProps: {
      attributes: { class: 'ds-editor', 'aria-label': 'Note content' },
      handleDrop: (_v, e) => { const files = [...(e.dataTransfer?.files ?? [])]; if (files.length) { e.preventDefault(); onAttach(files); return true; } return false; },
      handlePaste: (_v, e) => { const files = [...(e.clipboardData?.files ?? [])]; if (files.length) { onAttach(files); return true; } return false; },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML(), editor.getText()),
  });
  useEffect(() => { if (editorRef) editorRef.current = editor; }, [editor, editorRef]);
  return (
    <div className="flex min-h-0 flex-col">
      {editor && <Toolbar editor={editor} onAttach={onAttach} />}
      <EditorContent editor={editor} className="min-h-0 flex-1 px-1 pt-4" />
    </div>
  );
}

function Toolbar({ editor, onAttach }: { editor: Editor; onAttach: (files: File[]) => void }) {
  const [, force] = useState(0);
  useEffect(() => { const f = () => force(x => x + 1); editor.on('transaction', f); return () => { editor.off('transaction', f); }; }, [editor]);
  const fileRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);
  const c = () => editor.chain().focus();
  const B = ({ label, icon: Icon, active, onClick, disabled }: { label: string; icon: React.ComponentType<{ className?: string }>; active?: boolean; onClick: () => void; disabled?: boolean }) => (
    <Tooltip content={label}><button type="button" onClick={onClick} disabled={disabled} aria-label={label} aria-pressed={active} className={cn('grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-hover hover:text-text disabled:opacity-40', active && 'bg-hover text-primary')}><Icon className="size-4" /></button></Tooltip>
  );
  const sep = <span className="mx-1 h-5 w-px bg-border" />;
  return (
    <div className="sticky top-0 z-10 flex flex-wrap items-center gap-0.5 border-b border-border bg-card py-1.5" role="toolbar" aria-label="Formatting">
      <B label="Heading 1" icon={Heading1} active={editor.isActive('heading', { level: 1 })} onClick={() => c().toggleHeading({ level: 1 }).run()} />
      <B label="Heading 2" icon={Heading2} active={editor.isActive('heading', { level: 2 })} onClick={() => c().toggleHeading({ level: 2 }).run()} />
      <B label="Heading 3" icon={Heading3} active={editor.isActive('heading', { level: 3 })} onClick={() => c().toggleHeading({ level: 3 }).run()} />
      {sep}
      <B label="Bold (Ctrl+B)" icon={Bold} active={editor.isActive('bold')} onClick={() => c().toggleBold().run()} />
      <B label="Italic (Ctrl+I)" icon={Italic} active={editor.isActive('italic')} onClick={() => c().toggleItalic().run()} />
      <B label="Underline (Ctrl+U)" icon={Underline} active={editor.isActive('underline')} onClick={() => c().toggleUnderline().run()} />
      <B label="Strikethrough" icon={Strikethrough} active={editor.isActive('strike')} onClick={() => c().toggleStrike().run()} />
      <B label="Inline code" icon={Code} active={editor.isActive('code')} onClick={() => c().toggleCode().run()} />
      {sep}
      <B label="Bullet list" icon={List} active={editor.isActive('bulletList')} onClick={() => c().toggleBulletList().run()} />
      <B label="Numbered list" icon={ListOrdered} active={editor.isActive('orderedList')} onClick={() => c().toggleOrderedList().run()} />
      <B label="Checklist" icon={ListChecks} active={editor.isActive('taskList')} onClick={() => c().toggleTaskList().run()} />
      {sep}
      <B label="Link" icon={Link2} active={editor.isActive('link')} onClick={() => {
        if (editor.isActive('link')) { c().unsetLink().run(); return; }
        const url = prompt('Link URL', 'https://'); if (!url) return;
        c().extendMarkRange('link').setLink({ href: /^(https?:|mailto:)/.test(url) ? url : `https://${url}` }).run();
      }} />
      <B label="Code block" icon={SquareCode} active={editor.isActive('codeBlock')} onClick={() => c().toggleCodeBlock().run()} />
      <B label="Quote" icon={Quote} active={editor.isActive('blockquote')} onClick={() => c().toggleBlockquote().run()} />
      <B label="Divider" icon={Minus} onClick={() => c().setHorizontalRule().run()} />
      {sep}
      <B label="Insert image" icon={ImagePlus} onClick={() => imgRef.current?.click()} />
      <B label="Attach file" icon={Paperclip} onClick={() => fileRef.current?.click()} />
      <input ref={imgRef} type="file" accept="image/*" hidden onChange={e => { onAttach([...(e.target.files ?? [])]); e.target.value = ''; }} />
      <input ref={fileRef} type="file" multiple hidden onChange={e => { onAttach([...(e.target.files ?? [])].map(f => Object.assign(f, { forceAttach: true }))); e.target.value = ''; }} />
      <span className="ml-auto" />
      <B label="Undo" icon={Undo2} disabled={!editor.can().undo()} onClick={() => c().undo().run()} />
      <B label="Redo" icon={Redo2} disabled={!editor.can().redo()} onClick={() => c().redo().run()} />
    </div>
  );
}
