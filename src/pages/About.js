import { sitePath } from "../utils/sitePath";
import Header2 from "../components/Header2";
import Footer from "../components/Footer";
import about from "../data/about.json";
import "./About.css";

function About() {
  return (
    <div className="about-page">
      <Header2 activePage="about" />
      <main className="about-main">
        <section className="about-hero">
          <div className="about-breadcrumbs">
            <a href={sitePath("/")}>Главная</a>
            <span>/</span>
            <a href={sitePath("/about")}>О компании</a>
          </div>
          <div className="about-heading">
            <h1>{about.title}</h1>
            <p>{about.introduction}</p>
          </div>
        </section>

        <section className="about-intro">
          <img
            src={about.image}
            alt={about.imageAlt}
            loading="lazy"
          />
          <div className="about-intro-text">
            <h2>{about.productionTitle}</h2>
            {about.productionParagraphs.map((paragraph, index) => (
              <p key={index}>{paragraph}</p>
            ))}
          </div>
        </section>

        <section className="about-advantages" aria-label="Преимущества">
          {about.advantages.map((item) => (
            <article className="about-advantage" key={item.label}>
              <b>{item.value}</b>
              <h2>{item.label}</h2>
              <p>{item.text}</p>
            </article>
          ))}
        </section>

        <section className="about-quality">
          <div>
            <h2>{about.qualityTitle}</h2>
            <p>{about.qualityText}</p>
          </div>
          <a href={sitePath("/products")}>Смотреть продукцию</a>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default About;
