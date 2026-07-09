import { useCallback } from 'react';
import { useStore } from './store';

/** Opens the native photo/file picker and imports the chosen images/videos. */
export function usePickPhotos() {
  const { importFiles } = useStore();
  return useCallback(() => {
    const input = document.createElement('input');
    input.type = 'file';
    input.multiple = true;
    input.accept = 'image/*,video/*';
    input.onchange = () => { if (input.files && input.files.length) void importFiles(input.files); };
    input.click();
  }, [importFiles]);
}
