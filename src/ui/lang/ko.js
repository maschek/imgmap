/** @type {typeof import('./en.js').default} */
export default {
	editor: '이미지 맵 편집기', canvas: '영역이 있는 이미지', area: '영역 {id}', place: '왼쪽 {left}, 위쪽 {top}, 너비 {width}, 높이 {height}',
	noImage: '아직 이미지가 없습니다.', badImage: '이미지를 불러올 수 없습니다.',
	openImage: '이미지 열기', emptyTitle: '이미지를 열어 시작하세요', emptyText: '여기에 끌어다 놓거나, 붙여넣거나, 파일을 선택하세요.', drop: '놓으면 열립니다',
	haveMap: '이미 이미지 맵이 있나요? 가져오기', pasteFirst: '이미지 맵의 HTML을 여기에 붙여넣거나 파일을 가져온 다음, 해당 이미지를 여세요.', mapReady: '이미지 맵이 준비되었습니다. 이제 해당 이미지를 여세요.',
	badFile: '이 파일은 이미지로 표시할 수 없습니다. PNG, JPEG, GIF, WebP, AVIF, SVG를 사용할 수 있습니다.',
	keepTitle: '영역을 유지할까요?', keepText: '같은 그림의 새 버전이라면 유지하세요. 이미지 열기는 실행 취소할 수 없습니다.', keep: '영역 유지', removeAreas: '영역 제거',
	replaceTitle: '이미지 맵을 바꿀까요?', replaceText: '이미지와 모든 영역이 바뀝니다. 이 작업은 실행 취소할 수 없습니다.', replace: '바꾸기',
	tools: '도구', select: '선택', rect: '사각형', circle: '원', poly: '다각형',
	undo: '실행 취소', redo: '다시 실행', finish: '완료', stepBack: '마지막 꼭짓점 제거', cancel: '취소',
	mode: '모드', edit: '편집', test: '링크 테스트', zoom: '확대/축소', zoomIn: '확대', zoomOut: '축소', fit: '화면에 맞추기',

	areas: '영역', noAreas: '아직 영역이 없습니다. 도형을 선택하고 이미지 위에 그리세요.', allAreas: '모든 영역', rest: '이미지의 나머지 부분',
	noLink: '링크 없음', noText: '링크 텍스트 없음', missingLink: '영역 {n}에 링크가 없습니다', missingText: '영역 {n}에 링크 텍스트가 없습니다', missingAlt: '이미지에 설명이 없습니다',
	link: '링크', linkExample: '/page 또는 https://…', linkText: '링크 텍스트', linkTextHelp: '예: 영업시간',
	target: '여는 위치', targetNone: '기본값', targetBlank: '새 탭 (_blank)', targetSelf: '같은 탭 또는 프레임 (_self)', targetParent: '상위 프레임 (_parent)', targetTop: '전체 창 (_top)',
	targetOther: '기타…', targetName: '창 또는 프레임 이름',
	x: 'X', y: 'Y', width: '너비', height: '높이', centerX: '중심 X', centerY: '중심 Y', radius: '반지름',
	corners: '꼭짓점', cornersHelp: 'x,y  x,y  x,y – 3개 이상', tooltip: '툴팁',
	remove: '삭제', duplicate: '복제', moveUp: '위로 이동', moveDown: '아래로 이동',
	image: '이미지', imageAlt: '설명', imageAltHelp: '이미지를 볼 수 없는 사람을 위해 이미지의 내용을 설명합니다.',
	imageSrc: 'HTML에 쓸 주소', imageSrcHelp: '웹사이트에서 이미지가 위치할 주소입니다.', mapName: '맵 이름',

	code: 'HTML', format: '형식', html: '이미지 맵, 고정 크기', responsive: '이미지 맵, 페이지에 맞춰 크기 조절', svg: 'SVG 링크, 스크립트 없음', wiki: 'MediaWiki',
	aboutHtml: '표준 HTML입니다. 이미지가 {width}px 너비로 표시될 때 영역이 맞습니다. 여기서 편집하거나 다른 맵을 붙여넣어 바꿀 수 있습니다.',
	aboutResponsive: '페이지에서 이미지 크기가 바뀌면 영역도 따라 바뀝니다. 짧은 스크립트가 포함됩니다.',
	aboutSvg: '이미지 위에 놓이는 링크입니다. 스크립트 없이 이미지와 함께 크기가 바뀝니다.',
	aboutWiki: '위키백과처럼 ImageMap 확장 기능이 있는 위키용입니다. 링크가 없는 영역은 제외됩니다.',
	noMap: '이 텍스트에 <map>이 없습니다. 아무것도 가져오지 않았습니다.',
	importFile: '가져오기', download: '다운로드', copy: '복사', copied: '복사됨', copyFailed: '브라우저에서 복사를 허용하지 않았습니다. 텍스트가 선택되어 있으니 Ctrl+C 또는 ⌘C를 누르세요.',

	hintSelect: '영역을 클릭하면 변경할 수 있습니다. 배경을 끌면 화면이 이동합니다.', hintDrag: '끌어서 그리세요. 마지막에 그린 도형은 계속 옮길 수 있습니다.',
	hintNone: '영역을 그리려면 도형을 선택하세요.', hintSecond: '반대쪽 모서리에서 놓거나 클릭하세요. Esc를 누르면 취소됩니다.', hintPoly: '꼭짓점을 차례로 클릭하세요.', hintPolyMore: '마치려면 첫 번째 꼭짓점이나 ‘완료’를 클릭하세요.',
	hintTest: '영역을 클릭하면 링크를 볼 수 있습니다. 여기서는 아무것도 열리지 않습니다.', goesTo: '여는 주소: {href}', goesToNew: '새 탭에서 여는 주소: {href}'
};
