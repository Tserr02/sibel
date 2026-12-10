import { sitePath } from "../utils/sitePath";
import Header2 from "../components/Header2";
import Footer from "../components/Footer";
import { products } from "../data/products";
import { publicAsset } from "../utils/publicAsset";
import { useCollectionPreview } from "../utils/useCollectionPreview";
import "./Products.css";

function Products() {
  const preview = useCollectionPreview("products");
  const catalog = [...products, ...preview.filter(({ slug }) => !products.some((entry) => entry.slug === slug))];
  return (
    <div className="products-page">
      <Header2 activePage="products" />
      <main className="products-main">
        <section className="products-hero">
          <div className="products-hero-text">
            <div className="certificates-breadcrumbs">
              <a href={sitePath("/")}>Главная</a>
              <span>/</span>
              <a href={sitePath("/products")}>Продукция</a>
            </div>
            <h1 className="products-title">Продукция</h1>
          </div>
        </section>
        <section className="products-grid" aria-label="Каталог продукции">
          {catalog.map((product) => (
            <a
              className="products-card"
              href={sitePath(`/products/${product.slug}`)}
              key={product.slug}
              data-visual-ignore={product.previewUrl ? true : undefined}
            >
              <div className="products-card-media">
                <img
                  data-visual-key={`product/${product.slug}/cover`}
                  src={product.previewUrl || publicAsset(product.image)}
                  alt={product.title}
                  loading="lazy"
                />
              </div>
              <div className="products-card-body">
                <h2 data-visual-key={`product/${product.slug}/title`}>{product.title}</h2>
              </div>
            </a>
          ))}
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default Products;
