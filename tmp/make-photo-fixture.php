<?php
$im=imagecreatetruecolor(480,640);
imagefill($im,0,0,imagecolorallocate($im,228,231,236));
imagefilledellipse($im,240,180,180,180,imagecolorallocate($im,102,112,133));
imagefilledrectangle($im,85,320,395,639,imagecolorallocate($im,49,91,232));
imagejpeg($im,__DIR__.'/camera-private-test.jpg',85);
imagedestroy($im);
