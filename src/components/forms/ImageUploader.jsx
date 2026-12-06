import { useRef, useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { MEDIA_BUCKET, supabase } from '../../lib/supabase/client';
import { validateImageFile } from '../../lib/validation/validators';
import { Button } from '../ui/Primitives';

export function ImageUploader({ folder = 'misc', onUploaded, disabled = false, label = 'Upload Image' }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState(null);

  const handleFileChange = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validationError = validateImageFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (!supabase) {
      setError('Supabase client is not configured.');
      return;
    }

    setUploading(true);
    setError(null);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const storagePath = `${folder}/${safeName}`;

      const { error: uploadError } = await supabase.storage
        .from(MEDIA_BUCKET)
        .upload(storagePath, file, {
          cacheControl: '3600',
          upsert: false,
          contentType: file.type,
        });

      if (uploadError) throw uploadError;

      const { data: urlData } = supabase.storage.from(MEDIA_BUCKET).getPublicUrl(storagePath);
      onUploaded({
        storage_path: storagePath,
        public_url: urlData.publicUrl,
        fileName: file.name,
      });
    } catch (err) {
      setError(err.message || 'Image upload failed. Verify storage bucket & permissions.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/avif"
        className="sr-only"
        onChange={handleFileChange}
        disabled={disabled || uploading}
      />
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={disabled || uploading}
        onClick={() => inputRef.current?.click()}
      >
        {uploading ? (
          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
        ) : (
          <ImagePlus className="w-4 h-4" aria-hidden="true" />
        )}
        {uploading ? 'Uploading...' : label}
      </Button>
      <p className="text-xs text-muted">JPEG, PNG, WebP, or AVIF up to 5 MB (stored in {MEDIA_BUCKET}).</p>
      {error && (
        <p className="text-xs font-medium text-status-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
