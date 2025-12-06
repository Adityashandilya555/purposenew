import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '../ui/dialog';
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Loader2, Sparkles } from 'lucide-react';
import { generateInferenceRules } from '../../lib/gemini';
import { supabase } from '../../lib/supabase';
import { toast } from 'sonner';

interface CreateRoomDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRoomCreated: () => void;
}

import { colorOptions } from '../../lib/constants';

export function CreateRoomDialog({ open, onOpenChange, onRoomCreated }: CreateRoomDialogProps) {
  const [roomName, setRoomName] = useState('');
  const [roomDescription, setRoomDescription] = useState('');
  const [selectedColor, setSelectedColor] = useState(colorOptions[0]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const handleCreate = async () => {
    if (!roomName.trim() || !roomDescription.trim()) {
      toast.error('Please fill in all fields');
      return;
    }

    if (roomName.length < 3) {
      toast.error('Room name must be at least 3 characters');
      return;
    }

    if (roomDescription.length < 10) {
      toast.error('Room description must be at least 10 characters');
      return;
    }

    try {
      setIsGenerating(true);

      // Generate inference rules using Gemini
      const inferenceRules = await generateInferenceRules(roomName, roomDescription);

      setIsGenerating(false);
      setIsCreating(true);

      // Get current user
      const { data: { user } } = await supabase.auth.getUser();

      if (!user) {
        toast.error('You must be logged in to create a room');
        return;
      }

      // Save to Supabase - store the tailwind class for compatibility with existing rooms
      const { error } = await supabase
        .from('purpose_rooms')
        .insert({
          name: roomName.trim(),
          description: roomDescription.trim(),
          inference_rules: inferenceRules,
          color: selectedColor.tailwind,
          created_by: user.id,
        });

      if (error) {
        console.error('Error creating room:', error);
        toast.error('Failed to create room: ' + error.message);
        return;
      }

      toast.success('Purpose room created successfully!');

      // Reset form
      setRoomName('');
      setRoomDescription('');
      setSelectedColor(colorOptions[0]);

      // Close dialog and notify parent
      onOpenChange(false);
      onRoomCreated();

    } catch (error: any) {
      console.error('Error:', error);
      toast.error(error.message || 'Something went wrong');
    } finally {
      setIsGenerating(false);
      setIsCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="p-0 gap-0 border-0"
        style={{
          backgroundColor: '#1e1e1e',
          maxWidth: '420px',
          width: '420px',
        }}
      >
        <DialogTitle className="sr-only">Create Purpose Room</DialogTitle>
        <DialogDescription className="sr-only">
          Create a new purpose room by providing a name, description, and color.
        </DialogDescription>

        <div style={{ backgroundColor: '#1e1e1e', padding: '24px', position: 'relative', zIndex: 1 }}>
          {/* Header */}
          <div style={{ marginBottom: '20px' }}>
            <h2 style={{
              fontSize: '18px',
              fontWeight: '600',
              color: '#22d3ee',
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '6px'
            }}>
              <Sparkles style={{ width: '20px', height: '20px' }} />
              Create Purpose Room
            </h2>
            <p style={{ fontSize: '13px', color: '#9ca3af' }}>
              Name your room, describe it, and choose a color.
            </p>
          </div>

          {/* Room Name */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{
              fontSize: '13px',
              fontWeight: '500',
              color: '#d1d5db',
              display: 'block',
              marginBottom: '6px'
            }}>
              Room Name
            </label>
            <input
              type="text"
              placeholder="e.g., AI Ethics Advisor"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              style={{
                backgroundColor: '#0a0a0a',
                border: '1px solid #374151',
                color: '#fff',
                width: '100%',
                padding: '8px 12px',
                borderRadius: '6px',
                fontSize: '14px',
                outline: 'none'
              }}
              maxLength={100}
              disabled={isGenerating || isCreating}
            />
          </div>

          {/* Description */}
          <div style={{ marginBottom: '16px' }}>
            <label style={{
              fontSize: '13px',
              fontWeight: '500',
              color: '#d1d5db',
              display: 'block',
              marginBottom: '6px'
            }}>
              Description
            </label>
            <textarea
              placeholder="What should this room help with? What tone should it have?"
              value={roomDescription}
              onChange={(e) => setRoomDescription(e.target.value)}
              style={{
                width: '100%',
                height: '80px',
                padding: '8px 12px',
                backgroundColor: '#0a0a0a',
                border: '1px solid #374151',
                borderRadius: '6px',
                color: '#fff',
                fontSize: '14px',
                resize: 'none',
                fontFamily: 'inherit',
                outline: 'none'
              }}
              disabled={isGenerating || isCreating}
            />
            <p style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px' }}>
              {roomDescription.length} characters (min 10)
            </p>
          </div>

          {/* Color Selection */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{
              fontSize: '13px',
              fontWeight: '500',
              color: '#d1d5db',
              display: 'block',
              marginBottom: '8px'
            }}>
              Choose Color
            </label>
            <div style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(4, 1fr)',
              gap: '8px'
            }}>
              {colorOptions.map((color) => (
                <button
                  key={color.id}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  disabled={isGenerating || isCreating}
                  style={{
                    height: '36px',
                    borderRadius: '6px',
                    background: color.gradient,
                    border: selectedColor.id === color.id ? '2px solid #22d3ee' : '2px solid transparent',
                    cursor: 'pointer',
                    transition: 'transform 0.2s',
                    boxShadow: selectedColor.id === color.id ? '0 0 0 2px rgba(34, 211, 238, 0.2)' : 'none'
                  }}
                />
              ))}
            </div>
          </div>

          {/* Buttons */}
          <div style={{ display: 'flex', gap: '12px' }}>
            <button
              onClick={() => onOpenChange(false)}
              disabled={isGenerating || isCreating}
              style={{
                flex: 1,
                backgroundColor: 'transparent',
                border: '1px solid #374151',
                color: '#fff',
                height: '38px',
                borderRadius: '6px',
                cursor: 'pointer',
                fontSize: '14px'
              }}
            >
              Cancel
            </button>
            <button
              onClick={handleCreate}
              disabled={isGenerating || isCreating || !roomName.trim() || !roomDescription.trim()}
              style={{
                flex: 1,
                background: 'linear-gradient(to right, #06b6d4, #3b82f6)',
                color: '#fff',
                border: 'none',
                height: '38px',
                borderRadius: '6px',
                cursor: isGenerating || isCreating || !roomName.trim() || !roomDescription.trim() ? 'not-allowed' : 'pointer',
                fontSize: '14px',
                opacity: isGenerating || isCreating || !roomName.trim() || !roomDescription.trim() ? 0.5 : 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px'
              }}
            >
              {isGenerating ? (
                <>
                  <Loader2 style={{ width: '16px', height: '16px' }} className="animate-spin" />
                  Generating...
                </>
              ) : isCreating ? (
                <>
                  <Loader2 style={{ width: '16px', height: '16px' }} className="animate-spin" />
                  Creating...
                </>
              ) : (
                'Create Room'
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
