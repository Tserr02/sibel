import { publicAsset } from "../utils/publicAsset";
import { sitePath } from "../utils/sitePath";
import IconoirnavArrowLeft from "./IconoirnavArrowLeft";
import PropTypes from "prop-types";
import home from "../data/home.json";
import { getProductBySlug } from "../data/products";
import "./Component2.css";

const ktp = getProductBySlug("ktp");
const sho70 = getProductBySlug("sho70");
const she = getProductBySlug("she");
const Component2 = ({ className = "" }) => {
  const openProductsPage = () => {
    window.location.href = sitePath("/products");
  };

  return (
    <div className={`frame-parent3 ${className}`}>
      <div className="parent">
        <h2 className="h2">{home.activityTitle}</h2>
        <IconoirnavArrowLeft
          iconoirnavArrowLeftBackgroundColor="rgba(230, 81, 0, 0.21)"
          iconoirnavArrowLeftGap="4px"
          iconoirnavArrowLeftBorder="none"
          iconoirnavArrowLeftPadding="0px 24px"
          iconoirnavArrowLeftHeight="64px"
          iconoirnavArrowLeftBorderRadius="16px"
          iconoirnavArrowLeftWidth="unset"
          iconoirnavArrowLeftMargin="unset"
          iconoirnavArrowLeftPosition="unset"
          iconoirnavArrowLeftTop="unset"
          iconoirnavArrowLeftLeft="unset"
          iconoirnavArrowLeftBackdropFilter="unset"
          showTxt
          button="Смотреть продукцию"
          buttonColor="#e65100"
          iconoirnavArrowRight={publicAsset("./iconoir-nav-arrow-right.svg")}
          showIconoirnavArrowRight={false}
          iconoirnavArrowRightHeight="24px"
          iconoirnavArrowRightMaxHeight="unset"
          onClick={openProductsPage}
        />
      </div>
      <div className="frame-parent4">
        <section className="group">
          <div className="div3">{home.activityDescription}</div>
          <div className="vector-parent">
            <img className="vector-icon" alt="" src={publicAsset("./Vector-3.svg")} />
            <img
              className="image-202602031716-1-icon"
              loading="lazy"
              alt=""
              data-visual-key={`product/${ktp.slug}/cover`}
              src={ktp.image}
            />
            <div className="parent2">
              <h3 className="h3" data-visual-key={`product/${ktp.slug}/shortTitle`}>{ktp.shortTitle}</h3>
              <div className="div4">
                Комплектные трансформаторные подстанции
              </div>
            </div>
          </div>
        </section>
        <div className="highly-realistic-3d-2k-2026020-parent">
          <img
            className="highly-realistic-3d-2k-2026020-icon"
            loading="lazy"
            alt=""
            data-visual-key={`product/${sho70.slug}/cover`}
            src={sho70.image}
          />
          <div className="parent3">
            <h3 className="h32" data-visual-key={`product/${sho70.slug}/shortTitle`}>{sho70.shortTitle}</h3>
            <div className="div5">Панели распределительных щитов</div>
          </div>
          <img
            className="iconoirarrow-up-right"
            alt=""
            src={publicAsset("./iconoir-arrow-up-right.svg")}
          />
        </div>
        <div className="vector-group">
          <img className="frame-child2" alt="" src={publicAsset("./Vector-3.svg")} />
          <img
            className="highly-realistic-3d-2k-2026020-icon2"
            loading="lazy"
            alt=""
            data-visual-key={`product/${she.slug}/cover`}
            src={she.image}
          />
          <div className="parent4">
            <h3 className="h32" data-visual-key={`product/${she.slug}/shortTitle`}>{she.shortTitle}</h3>
            <div className="div6">Щиты этажные</div>
          </div>
        </div>
      </div>
    </div>
  );
};
Component2.propTypes = {
  className: PropTypes.string,
};
export default Component2;
