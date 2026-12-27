import { t } from './i18n'

/**
 * Ce qui part sur le réseau et ce qui n'en part pas. Écrit une fois (S610,
 * #345), montré à deux endroits : au départ, avant le bouton qui demande la
 * position, et dans l'aide. Tout changement de requête se relit ici.
 */
export function TexteConfidentialite({ testid }: { testid: string }) {
  return (
    <p className="champ-aide" data-testid={testid}>
      {t('« Autour de moi » utilise votre position seulement dans cet appareil, pour calculer les distances : ce site n’envoie vos coordonnées à personne, et seul le choix « Autour de moi » est gardé, pas la position. Pour vous situer, le navigateur peut interroger le service de localisation de son éditeur : ce site n’y a pas la main. La carte se centre sur le point de départ — votre position ou la commune choisie — ou sur les brasseries trouvées, et charge auprès d’OpenStreetMap les images de la zone affichée : ce serveur voit donc cette zone, à quelques kilomètres près, et votre adresse IP — comme pour toute carte en ligne. Le serveur de cette page (GitHub Pages) voit aussi votre adresse IP, comme tout site ouvert. Le point de départ fait demander à ce site, dès l’ouverture, la liste des communes de sa région — ou, avec « Autour de moi » et tant qu’aucun départ n’est choisi, celle de toute la France, la même pour tous.')}
    </p>
  )
}
