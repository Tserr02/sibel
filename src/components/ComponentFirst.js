import { publicAsset } from "../utils/publicAsset";
import IconoirnavArrowLeft from "./IconoirnavArrowLeft";
import PropTypes from "prop-types";
import home from "../data/home.json";
import "./ComponentFirst.css";
const ComponentFirst = ({ className = "" }) => {
  const scrollToContactForm = () => {
    document.getElementById("project-contact-form")?.scrollIntoView({
      behavior: "smooth",
      block: "start",
    });
  };

  return (
    <div className={`frame-container ${className}`}>
      <div className="frame-wrapper">
        <div className="frame-div">
          <div className="frame-parent2">
            <img
              className="frame-child"
              alt=""
              src={home.heroImage}
            />
            <div className="wrapper">
              <b className="b" style={{ whiteSpace: "pre-line" }}>
                {home.heroCaption}
              </b>
            </div>
          </div>
          <section className="frame-section">
            <div className="ellipse-parent">
              <div className="frame-item" />
              <div className="container">
                <h1 className="h1">{home.heroTitle}</h1>
              </div>
              <div className="div2" style={{ whiteSpace: "pre-line" }}>
                {home.heroDescription}
              </div>
            </div>
            <IconoirnavArrowLeft
              showTxt
              button="Оставить заявку"
              iconoirnavArrowRight={publicAsset("./iconoir-nav-arrow-right.svg")}
              showIconoirnavArrowRight={false}
              onClick={scrollToContactForm}
            />
          </section>
        </div>
      </div>
      <img
        className="frame-inner"
        loading="lazy"
        alt=""
        src={publicAsset("./Ellipse-1.svg")}
      />
    </div>
  );
};
ComponentFirst.propTypes = {
  className: PropTypes.string,
};
export default ComponentFirst;
