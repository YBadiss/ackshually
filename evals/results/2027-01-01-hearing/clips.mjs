// Test questions said by the Mac's voices. key: the words that change the ruling if misheard.
export const HINTS={
 chess:{en:['Chess','castling','castle','en passant','stalemate','checkmate','check','promotion','underpromotion','rook','knight','bishop','queen','king','pawn','rank','file','fifty-move rule','threefold repetition','touch-move'],
  fr:['Échecs','roque','roquer','petit roque','grand roque','prise en passant','pat','échec et mat','échec','promotion','tour','cavalier','fou','dame','roi','pion','rangée','colonne','règle des cinquante coups','triple répétition']},
 root:{en:['Root','Marquise de Cat','Eyrie Dynasties','Woodland Alliance','Vagabond','Riverfolk Company','Lizard Cult','Corvid Conspiracy','Underground Duchy','Decree','Vizier','sympathy token','roost','sawmill','recruiter','clearing','crafting','ambush','dominance card','turmoil','Lord of the Hundreds','Keepers in Iron','warriors','Birdsong','Daylight','Evening','keep','Wood','rule','outrage'],
  fr:['Root','Marquise de Chat','Dynasties de la Canopée','Alliance de la Forêt','Vagabond','Compagnie de la Rivière','Culte des Lézards','Conspiration Corvidée','Duché Souterrain','Décret','Vizir','jeton Sympathie','perchoir','scierie','recruteur','clairière','artisanat','embuscade','carte Domination','Chaos','guerriers','Aube','Jour','Crépuscule','donjon','bois','Indignation','hirelings','contrôler','bâtiment']},
}
export const CLIPS=[
 ['chess','en','Samantha','Can I castle out of check if the rook is being attacked?',['castle','check','rook']],
 ['chess','en','Daniel','Is it still en passant if my pawn only moved one square?',['en passant','pawn','one square']],
 ['chess','en','Moira','If I underpromote to a knight, does it give check straight away?',['underpromot','knight','check']],
 ['chess','en','Rishi','Does the fifty-move rule reset when a pawn moves?',['fifty|50','reset','pawn']],
 ['root','en','Karen','Can the Vagabond enter a clearing ruled by the Marquise de Cat?',['vagabond','clearing','marquise de cat']],
 ['root','en','Daniel','When the Eyrie falls into turmoil, do I lose points for the viziers in the decree?',['eyrie','turmoil','vizier','decree']],
 ['root','en','Samantha','Can I place a sympathy token in a clearing that has a roost?',['sympathy token','clearing','roost']],
 ['root','en','Tessa','Does an ambush card work if the Corvid Conspiracy has no warriors there?',['ambush','corvid conspiracy','no warriors']],
 ['root','en','Rishi','Who wins a tie for rule, the Eyrie or the Lizard Cult?',['tie','rule','eyrie','lizard cult']],
 ['root','en','Moira','Can the Underground Duchy craft with a sawmill, or only recruiters?',['duchy','craft','sawmill','recruiter']],
 ['chess','fr','Thomas','Est-ce que je peux roquer si ma tour est attaquée ?',['roquer','tour','attaqu']],
 ['chess','fr','Amélie','Le pat, c\'est une victoire ou un match nul ?',['pat','victoire','nul']],
 ['chess','fr','Jacques','Je peux prendre en passant si le pion a avancé d\'une seule case ?',['en passant','pion','une seule case']],
 ['chess','fr','Thomas','On peut promouvoir un pion en cavalier au lieu d\'une dame ?',['promouvoir','pion','cavalier','dame']],
 ['root','fr','Amélie','Le Vagabond peut entrer dans une clairière contrôlée par la Marquise de Chat ?',['vagabond','clairière','marquise de chat']],
 ['root','fr','Thomas','Quand le Décret échoue, je perds des points pour mes vizirs ?',['décret','point','vizir']],
 ['root','fr','Jacques','Je peux poser un jeton Sympathie là où il y a un perchoir ?',['jeton','sympathie','perchoir']],
 ['root','fr','Amélie','L\'embuscade marche si la Conspiration Corvidée n\'a pas de guerriers ?',['embuscade','conspiration corvid','guerrier']],
 ['root','fr','Thomas','Qui contrôle en cas d\'égalité, la Canopée ou le Culte des Lézards ?',['égalité','canopée','lézard']],
 ['root','fr','Jacques','Le Duché Souterrain peut fabriquer avec une scierie ou seulement un recruteur ?',['duché souterrain','fabriquer','scierie','recruteur']],
]
