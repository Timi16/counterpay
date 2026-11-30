'use client';

import { useEffect, useState } from 'react';
import { CopyButton } from './ui';

export function CopyPageLink() {
  const [url, setUrl] = useState('');
  useEffect(() => setUrl(window.location.href), []);
  return <CopyButton value={url} label="Copy link" />;
}
