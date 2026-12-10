import { sitePath } from "../utils/sitePath";
import { publicAsset } from "../utils/publicAsset";
import { useState } from "react";
import Header2 from "../components/Header2";
import Footer from "../components/Footer";
import certificates from "../data/certificates.json";
import { useCollectionPreview } from "../utils/useCollectionPreview";
import "./Certificates.css";

function Certificates() {
  const preview = useCollectionPreview("certificates");
  const certificateFile = (entry) => entry.document || entry.image;
  const allCertificates = [...certificates, ...preview.filter((item) =>
    !certificates.some((entry) => certificateFile(entry) === certificateFile(item)),
  )];
  const [selectedCertificate, setSelectedCertificate] = useState(null);
  const [certificateZoom, setCertificateZoom] = useState(1);

  const openCertificate = (certificate) => {
    setSelectedCertificate(certificate);
    setCertificateZoom(1);
  };

  const closeCertificate = () => {
    setSelectedCertificate(null);
    setCertificateZoom(1);
  };

  const toggleCertificateZoom = () => {
    setCertificateZoom((currentZoom) => (currentZoom === 1 ? 1.667 : 1));
  };

  return (
    <div className="certificates-page">
      <Header2 activePage="certificates" />
      <main className="certificates-main">
        <section className="certificates-hero">
          <div className="certificates-breadcrumbs">
            <a href={sitePath("/")}>Главная</a>
            <span>/</span>
            <a href={sitePath("/certificates")}>Сертификаты</a>
          </div>
          <div className="certificates-heading">
            <h1>Сертификаты</h1>
            <p>
              Каждое оборудование, выпускаемое нашей компанией,
              сертифицировано в соответствии с российскими и международными
              стандартами безопасности и качества. Мы гарантируем, что все наши
              изделия соответствуют строгим требованиям безопасности и
              техническим регламентам.
            </p>
          </div>
        </section>

        <section className="certificates-grid" aria-label="Список сертификатов">
          {allCertificates.map((certificate) => certificate.document ? (
            <a
              key={certificate.document}
              className="certificates-card certificates-pdf-card"
              href={certificate.previewUrl || publicAsset(certificate.document)}
              target="_blank"
              rel="noopener noreferrer"
              data-visual-ignore={certificate.previewUrl ? true : undefined}
            >
              <div className="certificates-card-media certificates-pdf-label">Открыть PDF</div>
              <h2 data-visual-key={`certificate/${certificate.document}/title`}>{certificate.title}</h2>
            </a>
          ) : (
            <article
              className="certificates-card"
              key={certificate.image}
              data-visual-ignore={certificate.previewUrl ? true : undefined}
              tabIndex="0"
              role="button"
              onClick={() => openCertificate(certificate)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  openCertificate(certificate);
                }
              }}
            >
              <div className="certificates-card-media">
                <img
                  className={certificate.imageClassName || "certificates-image"}
                  data-visual-key={`certificate/${certificate.image}/image`}
                  src={certificate.previewUrl || publicAsset(certificate.image)}
                  alt={certificate.title}
                  loading="lazy"
                />
              </div>
              <h2 data-visual-key={`certificate/${certificate.image}/title`}>{certificate.title}</h2>
            </article>
          ))}
        </section>
      </main>
      {selectedCertificate && (
        <div
          className="certificate-modal"
          role="dialog"
          aria-modal="true"
          aria-label={selectedCertificate.title}
          data-visual-ignore={selectedCertificate.previewUrl ? true : undefined}
          onClick={closeCertificate}
        >
          <div
            className="certificate-modal-content"
            onClick={(event) => event.stopPropagation()}
          >
            <button
              className="certificate-modal-close"
              type="button"
              aria-label="Закрыть"
              onClick={closeCertificate}
            >
              ×
            </button>
            <div
              className={`certificate-modal-image-wrap${
                certificateZoom > 1 ? " certificate-modal-image-wrap-zoomed" : ""
              }`}
              role="button"
              tabIndex="0"
              aria-label={
                certificateZoom === 1
                  ? "Увеличить изображение"
                  : "Уменьшить изображение"
              }
              onClick={toggleCertificateZoom}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  toggleCertificateZoom();
                }
              }}
            >
              <img
                data-visual-key={`certificate/${selectedCertificate.image}/image`}
                src={selectedCertificate.previewUrl || publicAsset(selectedCertificate.image)}
                alt={selectedCertificate.title}
                style={{ "--certificate-zoom": certificateZoom }}
              />
            </div>
            <h2 data-visual-key={`certificate/${selectedCertificate.image}/title`}>{selectedCertificate.title}</h2>
          </div>
        </div>
      )}
      <Footer />
    </div>
  );
}

export default Certificates;
