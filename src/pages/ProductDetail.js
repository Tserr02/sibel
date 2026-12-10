import { sitePath } from "../utils/sitePath";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import Header2 from "../components/Header2";
import Footer from "../components/Footer";
import { getProductBySlug } from "../data/products";
import { publicAsset } from "../utils/publicAsset";
import { useCollectionPreview } from "../utils/useCollectionPreview";
import "./ProductDetail.css";

function ProductDetail() {
  const { productSlug } = useParams();
  const preview = useCollectionPreview("products");
  const previewCharacteristics = useCollectionPreview("characteristics");
  const previewGalleryRemovals = useCollectionPreview("galleryRemovals");
  const product = getProductBySlug(productSlug) ?? preview.find(({ slug }) => slug === productSlug);
  const [selectedGalleryItem, setSelectedGalleryItem] = useState(null);
  const [galleryZoom, setGalleryZoom] = useState(1);
  const [previewPhotos, setPreviewPhotos] = useState(null);

  useEffect(() => {
    const update = () => setPreviewPhotos(window.sibelGalleryPreview ?? null);
    window.addEventListener("sibel-gallery-preview", update);
    update();
    return () => window.removeEventListener("sibel-gallery-preview", update);
  }, []);

  const openGalleryItem = (item) => {
    setSelectedGalleryItem(item);
    setGalleryZoom(1);
  };

  const closeGalleryItem = () => {
    setSelectedGalleryItem(null);
    setGalleryZoom(1);
  };

  const toggleGalleryZoom = () => {
    setGalleryZoom((currentZoom) => (currentZoom === 1 ? 1.667 : 1));
  };

  if (!product) {
    return (
      <div className="product-detail-page">
        <Header2 activePage="products" />
        <main className="product-detail-main">
          <section className="product-detail-not-found">
            <h1>Продукт не найден</h1>
            <a href={sitePath("/products")}>Вернуться к продукции</a>
          </section>
        </main>
        <Footer />
      </div>
    );
  }

  const field = (name) => `product/${product.slug}/${name}`;
  const photo = (image) => field(image === product.image ? "cover" : `photo/${image}`);
  const photoSource = (item) => item.previewUrl || (item.image === product.image && product.previewUrl) || publicAsset(item.image);
  const savedGallery = product.gallery ?? [];
  const characteristics = previewCharacteristics.find(({ slug }) => slug === productSlug)?.values ?? product.characteristics ?? [];
  const newPhotos = previewPhotos?.filter((item) =>
    item.slug === productSlug && !savedGallery.some(({ image }) => image === item.image),
  ) ?? [];
  const remainingPhotos = new Map(previewGalleryRemovals.filter(({ slug }) => slug === productSlug)
    .map(({ image, title, after }) => [JSON.stringify([image, title]), after]));
  const visibleGallery = [...savedGallery, ...newPhotos].filter(({ image, title }) => {
    const key = JSON.stringify([image, title]);
    const remaining = remainingPhotos.get(key);
    if (remaining === undefined) return true;
    if (!remaining) return false;
    remainingPhotos.set(key, remaining - 1);
    return true;
  });

  return (
    <div className="product-detail-page">
      <Header2 activePage="products" />
      <main className="product-detail-main" data-visual-ignore={product.previewUrl ? true : undefined}>
        <section className="product-detail-breadcrumbs">
          <a href={sitePath("/")}>Главная</a>
          <span>/</span>
          <a href={sitePath("/products")}>Продукция</a>
          <span>/</span>
          <span data-visual-key={field("shortTitle")}>{product.shortTitle}</span>
        </section>

        <section className="product-detail-hero">
          <div className="product-detail-image">
            <img data-visual-key={photo(product.heroImage)} src={product.previewUrl || publicAsset(product.heroImage)} alt={product.title} />
          </div>
          <div className="product-detail-intro">
            <h1 data-visual-key={field("title")}>{product.title}</h1>
            <p data-visual-key={field("description")}>{product.description}</p>
            <div className="product-detail-characteristics" hidden={!characteristics.length}>
              <h2>Основные характеристики</h2>
              <ul data-visual-ignore>
                {characteristics.map((characteristic, index) => (
                  <li key={index}>
                    <img
                      src={publicAsset("./iconoir-flash-solid.svg")}
                      alt=""
                    />
                    <span>{characteristic}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="product-detail-bottom">
              <a className="product-detail-cta" href={sitePath("/#project-contact-form")}>
                Рассчитать стоимость
              </a>
              {product.note && <p className="product-detail-note">{product.note}</p>}
            </div>
          </div>
        </section>

        {/*
        <section className="product-detail-download">
          <img src={publicAsset("./merged-asset-1@2x.png")} alt="" />
          <div>
            <h2>Типоисполнения электрощитового оборудования</h2>
            <p>Скачайте файл, чтобы ознакомиться с параметрами модели.</p>
            <a href={sitePath("/products")} className="product-detail-outline-button">
              Скачать файл
            </a>
          </div>
        </section>
        */}

        <section id="product-gallery" className="product-detail-gallery" hidden={!visibleGallery.length}>
          <h2>Фото нашей продукции</h2>
          <div className="product-detail-gallery-grid">
            {visibleGallery.map((item, index) => (
              <article
                key={`${item.title}-${item.image}-${index}`}
                tabIndex="0"
                role="button"
                data-visual-ignore={item.previewUrl ? true : undefined}
                data-gallery-image={item.image}
                data-gallery-title={item.title}
                onClick={() => openGalleryItem(item)}
                onKeyDown={(event) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    openGalleryItem(item);
                  }
                }}
              >
                <img
                  data-visual-key={photo(item.image)}
                  src={photoSource(item)}
                  alt={item.title}
                  loading="lazy"
                />
                <b data-visual-key={field(`caption/${item.image}`)}>{item.title}</b>
              </article>
            ))}
          </div>
        </section>
      </main>
      {selectedGalleryItem && (
        <div
          className="product-gallery-modal"
          role="dialog"
          aria-modal="true"
          aria-label={selectedGalleryItem.title}
          data-visual-ignore={selectedGalleryItem.previewUrl || product.previewUrl ? true : undefined}
          onClick={closeGalleryItem}
        >
          <div
            className="product-gallery-modal-content"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="product-gallery-modal-close"
              type="button"
              aria-label="Закрыть"
              onClick={closeGalleryItem}
            >
              x
            </button>
            <div
              className={`product-gallery-modal-image-wrap${
                galleryZoom > 1 ? " product-gallery-modal-image-wrap-zoomed" : ""
              }`}
              role="button"
              tabIndex="0"
              aria-label={
                galleryZoom === 1
                  ? "Увеличить изображение"
                  : "Уменьшить изображение"
              }
              onClick={toggleGalleryZoom}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggleGalleryZoom();
                }
              }}
            >
              <img
                data-visual-key={photo(selectedGalleryItem.image)}
                src={photoSource(selectedGalleryItem)}
                alt={selectedGalleryItem.title}
                style={{ "--product-gallery-zoom": galleryZoom }}
              />
            </div>
            <h2 data-visual-key={field(`caption/${selectedGalleryItem.image}`)}>{selectedGalleryItem.title}</h2>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
}

export default ProductDetail;
