const mediaRatios = ['original', 'free', '1/1', '4/3', '16/9', '3/4'];
const mediaFits = ['cover', 'contain', 'original'];
const mediaRepeats = ['no-repeat', 'repeat', 'repeat-x', 'repeat-y'];
const mediaNumbers = {
  x: [0, 100], y: [0, 100], opacity: [0, 100], overlay_opacity: [0, 100],
  width: [16, 1920], height: [16, 1920], max_width: [16, 1920], radius: [0, 100],
  intrinsic_width: [1, 4096], intrinsic_height: [1, 4096],
  brightness: [50, 150], contrast: [50, 150], saturation: [0, 150],
};
const mediaTargets = new WeakMap();

function validMediaPlacement(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      typeof value.image_id !== 'string' || !/^[a-f0-9]{32}$/.test(value.image_id)) return false;
  return Object.entries(value).every(([key, item]) => {
    if (key === 'image_id') return true;
    if (['width', 'height', 'max_width'].includes(key) && item === null) return true;
    if (Object.hasOwn(mediaNumbers, key)) {
      const [min, max] = mediaNumbers[key];
      return Number.isInteger(item) && item >= min && item <= max;
    }
    if (['alt', 'caption'].includes(key)) return typeof item === 'string' && item.length <= 350;
    if (['decorative', 'shadow', 'border'].includes(key)) return typeof item === 'boolean';
    if (key === 'ratio') return mediaRatios.includes(item);
    if (key === 'fit') return mediaFits.includes(item);
    if (key === 'repeat') return mediaRepeats.includes(item);
    if (key !== 'crop') return false;
    if (item === null) return true;
    return typeof item === 'object' && Object.keys(item).length === 4 &&
      ['x', 'y', 'width', 'height'].every(name => Number.isInteger(item[name]) && item[name] >= 0) &&
      item.width >= 10 && item.height >= 10 && item.x + item.width <= 100 && item.y + item.height <= 100;
  });
}

function referencedMedia(record) {
  return [
    ...(record?.blocks || []).map(block => block.image_id),
    ...Object.values(record?.appearance || {}).map(style => style.media?.image_id),
  ].filter(id => /^[a-f0-9]{32}$/.test(id || ''));
}

function mediaSource(id, variant = 'display') {
  if (typeof previewRuntime !== 'undefined') return previewRuntime.image(id, variant);
  return (typeof apiBase === 'undefined' ? '' : apiBase) + '/api/cms/images/' + id + '?variant=' + variant;
}

function paintMediaImage(image, placement, url = mediaSource(placement.image_id)) {
  const crop = placement.crop;
  const position = (placement.x ?? 50) + '% ' + (placement.y ?? 50) + '%';
  const px = key => placement[key] ? placement[key] + 'px' : '';
  if (image.getAttribute('src') !== url) image.src = url;
  image.alt = placement.decorative ? '' : placement.alt || '';
  if (placement.intrinsic_width && placement.intrinsic_height) {
    image.width = placement.intrinsic_width;
    image.height = placement.intrinsic_height;
  } else {
    image.removeAttribute('width');
    image.removeAttribute('height');
  }
  image.style.width = px('width');
  image.style.height = placement.ratio === 'free' && placement.height ? px('height') : 'auto';
  image.style.maxWidth = placement.max_width ? 'min(100%, ' + px('max_width') + ')' : '100%';
  image.style.aspectRatio = ['original', 'free', undefined].includes(placement.ratio) ? '' : placement.ratio;
  image.style.objectFit = placement.fit === 'original' ? 'none' : placement.fit || 'cover';
  image.style.objectPosition = position;
  image.style.opacity = String((placement.opacity ?? 100) / 100);
  image.style.borderRadius = (placement.radius || 0) + 'px';
  image.style.border = placement.border ? '1px solid var(--public-line, #45617f)' : '';
  image.style.boxShadow = placement.shadow ? '0 8px 28px #0006' : '';
  image.style.filter = 'brightness(' + (placement.brightness ?? 100) + '%) contrast(' +
    (placement.contrast ?? 100) + '%) saturate(' + (placement.saturation ?? 100) + '%)';
  image.style.setProperty('object-view-box', crop ? 'inset(' + [
    crop.y, 100 - crop.x - crop.width, 100 - crop.y - crop.height, crop.x,
  ].map(value => value + '%').join(' ') + ')' : '');
}

function paintMediaTarget(node, placement, kind, overlay) {
  const settings = validMediaPlacement(placement) ? placement : null;
  let layer = mediaTargets.get(node);
  if (!layer && kind === 'logo' && node.hasAttribute('data-brand-slot')) {
    layer = node.querySelector(':scope > [data-media-layer="logo"]');
    if (layer) mediaTargets.set(node, layer);
  }
  if (!settings) {
    if (layer) {
      layer.remove();
      node.removeAttribute('data-media-active');
      mediaTargets.delete(node);
    }
    return;
  }
  if (!layer) {
    layer = document.createElement(kind === 'image' ? 'figure' : 'span');
    layer.dataset.mediaLayer = kind;
    if (kind === 'image') node.append(layer);
    else node.prepend(layer);
    mediaTargets.set(node, layer);
    node.dataset.mediaActive = kind;
    if (kind !== 'image') layer.setAttribute('aria-hidden', 'true');
  }
  if (kind === 'background') {
    layer.style.setProperty('--media-image', 'url("' + mediaSource(settings.image_id) + '")');
    layer.style.setProperty('--media-position', (settings.x ?? 50) + '% ' + (settings.y ?? 50) + '%');
    layer.style.setProperty('--media-repeat', settings.repeat || 'no-repeat');
    layer.style.setProperty('--media-fit', settings.fit === 'original' ? 'auto' : settings.fit || 'cover');
    layer.style.setProperty('--media-opacity', String((settings.opacity ?? 100) / 100));
    layer.style.setProperty('--media-overlay', overlay || 'transparent');
    layer.style.setProperty('--media-overlay-opacity', String((settings.overlay_opacity ?? 35) / 100));
    return;
  }
  let image = layer.querySelector('img');
  if (!image) {
    image = document.createElement('img');
    if (kind === 'image') image.loading = 'lazy';
    layer.append(image);
  }
  paintMediaImage(image, kind === 'logo' ? { ...settings, decorative: true, fit: 'contain' } : settings);
  let caption = layer.querySelector('figcaption');
  if (kind === 'image' && settings.caption) {
    if (!caption) {
      caption = document.createElement('figcaption');
      layer.append(caption);
    }
    caption.textContent = settings.caption;
  } else caption?.remove();
}

function paintFavicon(placement) {
  let link = document.querySelector('link[data-media-favicon]');
  if (!validMediaPlacement(placement)) {
    link?.remove();
    return;
  }
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    link.dataset.mediaFavicon = '';
    document.head.append(link);
  }
  const url = mediaSource(placement.image_id, 'thumbnail');
  if (link.getAttribute('href') !== url) link.href = url;
}
