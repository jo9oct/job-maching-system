import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Smile } from "lucide-react";
import { cn } from "@/lib/utils";

const categories: Record<string, string[]> = {
  "Smileys": ["😀","😃","😄","😁","😆","😅","🤣","😂","🙂","🙃","😉","😊","😇","🥰","😍","🤩","😘","😗","😚","😙","😋","😛","😜","🤪","😝","🤑","🤗","🤭","🤫","🤔","🤐","😐","😑","😶","😏","😒","🙄","😬","🤥","😌","😔","😪","🤤","😴"],
  "Gestures": ["👍","👎","👌","✌️","🤞","🤟","🤘","🤙","👈","👉","👆","🖕","👇","☝️","👋","🤚","🖐","✋","🖖","👏","🙌","🤲","🙏","💪","🫶","🫰"],
  "Hearts": ["❤️","🧡","💛","💚","💙","💜","🖤","🤍","🤎","💔","❣️","💕","💞","💓","💗","💖","💘","💝","💟"],
  "Animals": ["🐶","🐱","🐭","🐹","🐰","🦊","🐻","🐼","🐨","🐯","🦁","🐮","🐷","🐸","🐵","🦄","🐔","🦆","🦉","🦅"],
  "Food": ["🍎","🍌","🍇","🍓","🍑","🍍","🥭","🍔","🍟","🍕","🌮","🌯","🍣","🍜","🍰","🍩","🍪","☕","🍺","🍷"],
  "Symbols": ["🔥","✨","⭐","🌟","💯","✅","❌","⚠️","🚀","🎉","🎊","🏆","💎","👑","💰","🎯","💡","📌","🔔","💬"],
};

export const EmojiPicker = ({ onSelect }: { onSelect: (e: string) => void }) => {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState("Smileys");
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" type="button"><Smile className="h-4 w-4" /></Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72 p-0">
        <div className="flex gap-0.5 overflow-x-auto border-b border-border p-1">
          {Object.keys(categories).map((c) => (
            <button
              key={c}
              onClick={() => setTab(c)}
              className={cn("shrink-0 rounded px-2 py-1 text-[11px] font-medium transition",
                tab === c ? "bg-primary/15 text-primary" : "text-muted-foreground hover:bg-muted")}
            >{c}</button>
          ))}
        </div>
        <div className="grid max-h-56 grid-cols-8 gap-0.5 overflow-y-auto p-2 text-xl">
          {categories[tab].map((e, i) => (
            <button
              key={`${e}-${i}`}
              onClick={() => { onSelect(e); }}
              className="aspect-square rounded transition hover:bg-muted"
            >{e}</button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
};
