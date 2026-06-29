import { useEffect, useState } from "react";
import { getMedia } from "../services/media";

/** Plays a video stored in IndexedDB, falling back to the poster image. */
export function VideoPlayer({
  mediaId,
  poster,
  className,
}: {
  mediaId: string;
  poster?: string;
  className?: string;
}) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    getMedia(mediaId)
      .then((blob) => {
        if (!active || !blob) return;
        objectUrl = URL.createObjectURL(blob);
        setUrl(objectUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [mediaId]);

  if (!url) {
    return poster ? <img src={poster} alt="" className={className} /> : null;
  }
  return <video src={url} poster={poster} controls playsInline className={className} />;
}
