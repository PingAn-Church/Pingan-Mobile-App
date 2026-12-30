import React, { useEffect, useRef, useState } from "react";
import { Image, View } from "react-native";
import { resolvePresignedAssetUrl } from "../service/OSSService";
import {
  getLocalUri as getCachedMedia,
  peekLocalUri as peekCachedMedia,
} from "../service/MediaCacheService";

// OSS folders this app owns. These live in a private bucket (need a presigned URL to
// view) and are safe to cache by object path: every change uploads under a NEW key,
// so the path — our cache key — changes and the cache self-invalidates (no notify
// model needed). URLs outside these folders (e.g. pasted external links) render as-is.
const MANAGED_PREFIXES = [
  "userProfilePictures/",
  "groupProfilePictures/",
  "coursePictures/",
  "conversations/",
  "documents/",
  "eventPictures/",
  "announcementPictures/",
  "otherPictures/",
  "threadPictures/",
];

const isManaged = (url) =>
  typeof url === "string" && MANAGED_PREFIXES.some((p) => url.includes(p));

/**
 * Drop-in <Image> for managed OSS assets (avatars, group icons, course covers, ...).
 * Serves the file from the on-device MediaCacheService, downloading once via a
 * presigned URL on a miss, then rendering the local file thereafter — so the same
 * image isn't re-downloaded on every render (and it shows in the storage counter /
 * Clear cache). Falls back to the remote presigned URL if it can't be cached, and to
 * `fallbackSource` while resolving or when there's no uri.
 *
 * @param uri            stored object URL/path (the cache identity)
 * @param type           OSS file type for presigning ("profile" | "group" | "course" | ...)
 * @param conversationId Required when resolving a group icon.
 * @param fallbackSource RN Image source shown when there's no resolved uri (e.g. a default avatar)
 * @param onResolved     Called with the URL actually being drawn (local cache file or
 *                       presigned remote), or null while resolving — for a tap-to-view.
 */
export default function CachedImage({
  uri,
  type,
  conversationId = undefined,
  fallbackSource = null,
  style,
  onResolved = undefined,
  ...rest
}) {
  const managed = isManaged(uri);
  const [resolved, setResolved] = useState(() => ({
    key: uri || null,
    uri: uri ? (managed ? peekCachedMedia(uri) : uri) : null,
  }));

  useEffect(() => {
    let active = true;

    if (!uri) {
      setResolved({ key: null, uri: null });
      return;
    }
    if (!managed) {
      setResolved({ key: uri, uri }); // external URL — render directly
      return;
    }

    const cached = peekCachedMedia(uri);
    if (cached) {
      setResolved({ key: uri, uri: cached });
      return () => {
        active = false;
      };
    }

    // Cache miss: download once (keyed by object path), fall back to the remote
    // presigned URL only if it couldn't be cached.
    setResolved({ key: uri, uri: null });
    (async () => {
      const local = await getCachedMedia(uri, (u) =>
        resolvePresignedAssetUrl(u, type, { conversationId })
      );
      if (!active) return;
      if (local) {
        setResolved({ key: uri, uri: local });
        return;
      }
      const remote = await resolvePresignedAssetUrl(uri, type, { conversationId });
      if (active) setResolved({ key: uri, uri: remote || null });
    })();

    return () => {
      active = false;
    };
  }, [uri, type, conversationId, managed]);

  const currentKey = uri || null;
  const resolvedUri = resolved.key === currentKey ? resolved.uri : null;

  // Read through a ref so an inline arrow from the parent doesn't re-fire this
  // on every render; only a change in the URL itself does.
  const onResolvedRef = useRef(onResolved);
  onResolvedRef.current = onResolved;
  useEffect(() => {
    onResolvedRef.current?.(resolvedUri);
  }, [resolvedUri]);

  const source = resolvedUri ? { uri: resolvedUri } : fallbackSource;
  // Android loads a transparent 1×1 bitmap for a null source. Keep the layout
  // without firing an onLoad for that placeholder while the cache is cold.
  if (!source) return <View style={style} />;
  return (
    <Image
      key={resolvedUri || "fallback"}
      source={source}
      style={style}
      {...rest}
      onLoad={resolvedUri ? rest.onLoad : undefined}
    />
  );
}
