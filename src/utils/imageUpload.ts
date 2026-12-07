export function resizeImageFileToDataUrl(
  file: File,
  maxDimension = 960,
  maxDataUrlLength = 175000,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Invalid image data.'));
        return;
      }

      const img = new Image();
      img.onerror = () => reject(new Error('Selected file is not a supported image.'));
      img.onload = () => {
        let dim = maxDimension;
        let quality = 0.82;
        let output = '';

        for (let attempt = 0; attempt < 5; attempt += 1) {
          const scale = Math.min(1, dim / Math.max(img.width, img.height));
          const width = Math.max(1, Math.round(img.width * scale));
          const height = Math.max(1, Math.round(img.height * scale));

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          output = canvas.toDataURL('image/jpeg', quality);
          if (output.length <= maxDataUrlLength) {
            resolve(output);
            return;
          }
          dim = Math.round(dim * 0.78);
          quality = Math.max(0.45, quality - 0.1);
        }

        if (output.length > maxDataUrlLength) {
          reject(new Error('Image is too large even after compression. Try a smaller photo or paste a URL.'));
          return;
        }
        resolve(output);
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}
