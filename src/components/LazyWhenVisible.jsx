// src/components/LazyWhenVisible.jsx – render a lazy() component only once its slot nears the viewport.
// Used for heavy below-the-fold blocks (Leaflet map…) so their JS is not part of the first load on slow 4G.
import React, { Suspense, useEffect, useRef, useState } from "react";

export default function LazyWhenVisible({ component: Component, minHeight = 400, rootMargin = "400px", ...props }) {
  const slotRef = useRef(null);
  const [visible, setVisible] = useState(() => typeof IntersectionObserver === "undefined");

  useEffect(() => {
    if (visible) return undefined;
    const node = slotRef.current;
    if (!node) return undefined;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible, rootMargin]);

  // Placeholder keeps the space reserved so the page does not jump (CLS) when the block arrives.
  const placeholder = <div aria-hidden="true" style={{ minHeight }} />;

  return (
    <div ref={slotRef}>
      {visible ? (
        <Suspense fallback={placeholder}>
          <Component {...props} />
        </Suspense>
      ) : (
        placeholder
      )}
    </div>
  );
}
